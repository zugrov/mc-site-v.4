const express = require('express');
const rateLimit = require('express-rate-limit');

const { generateLeadId, generateHoneypotLeadId } = require('../lib/leadId');
const {
  leadStep1Schema,
  leadStep2Schema,
  formatValidationError,
} = require('../lib/validation');
const {
  createLead,
  updateLead,
  appendDuplicateLeadComment,
  getLeadComments,
  buildCommentsForStore,
} = require('../lib/bitrix');
const {
  sendLeadMessage,
  editMessageMarkCrmOk,
  sendEnrichMessage,
  notifyFailedLeadFallback,
  notifyManagerNewTask,
} = require('../lib/telegram');
const { logLeadAttempt } = require('../lib/logger');
const { saveFailedLead } = require('../lib/fallbackStore');
const { saveLeadMeta, getLeadMeta } = require('../lib/leadStore');
const { findRecent, upsert } = require('../lib/contactsIndex');
const { getSlaDeadline } = require('../lib/businessHours');
const { createFirstContactTask } = require('../lib/bitrixTasks');
const { saveTask } = require('../lib/slaStore');
const {
  sendLeadNotifyEmail,
  sendEnrichNotifyEmail,
} = require('../lib/leadEmail');

const router = express.Router();

const LEAD_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const LEAD_LIMIT_MAX = 10;
const RATE_LIMIT_MESSAGE = 'Не получилось отправить заявку. Повторите попытку через 10 минут — или напишите нам напрямую в Telegram: https://t.me/maxima_com';

// req.ip с trust proxy 'loopback' уже содержит реальный IP клиента за nginx.
function getClientIp(req) {
  return req.ip || 'unknown';
}

async function handleSlaWorkflow(bitrixId, leadId, payload) {
  const deadlineIso = getSlaDeadline(new Date());
  const ownerId = process.env.BITRIX_DEFAULT_OWNER_ID;

  const taskId = await createFirstContactTask({
    bitrixLeadId: bitrixId,
    leadId,
    payload,
    deadlineIso,
    ownerId,
  });

  await notifyManagerNewTask(payload, leadId, deadlineIso);

  saveTask({
    lead_id: leadId,
    bitrix_id: bitrixId,
    bitrix_task_id: taskId,
    name: payload.name,
    deadline: deadlineIso,
    escalated: false,
    completed: false,
  });
}

// Хоноупот и валидация идут до лимитера: ловушка для ботов и ошибки формы
// не должны расходовать квоту заявок с одного IP.
function prepareLeadBody(req, res, next) {
  const body = {
    ...req.body,
    user_agent: req.headers['user-agent'] || '',
  };

  if (body.middle_name && body.middle_name.trim()) {
    return res.json({
      status: 'ok',
      lead_id: generateHoneypotLeadId(),
      crm_status: 'created',
    });
  }

  const parsed = leadStep1Schema.safeParse(body);

  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: formatValidationError(parsed.error),
    });
  }

  req.leadPayload = parsed.data;
  return next();
}

router.post('/lead', prepareLeadBody, rateLimit({
  windowMs: LEAD_LIMIT_WINDOW_MS,
  max: LEAD_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: RATE_LIMIT_MESSAGE,
  },
}), async (req, res) => {
  const payload = req.leadPayload;
  const leadId = generateLeadId();
  const timestamp = new Date().toISOString();
  let crmStatus = 'failed';
  let bitrixId = null;
  let telegramResult = null;
  let bitrixError = null;
  let telegramError = null;
  let slaError = null;
  let leadEmailError = null;

  const duplicate = findRecent(payload.contact);

  if (duplicate) {
    try {
      const existingComments = await getLeadComments(duplicate.bitrix_id);
      await appendDuplicateLeadComment(
        duplicate.bitrix_id,
        payload,
        leadId,
        existingComments,
      );
      bitrixId = duplicate.bitrix_id;
      crmStatus = 'duplicate';
    } catch (error) {
      bitrixError = error.message;
    }
  } else {
    try {
      bitrixId = await createLead(payload, leadId);
      crmStatus = 'created';
      upsert(payload.contact, {
        lead_id: leadId,
        bitrix_id: bitrixId,
      });
    } catch (error) {
      bitrixError = error.message;
    }
  }

  try {
    telegramResult = await sendLeadMessage(payload, leadId, crmStatus);
  } catch (error) {
    telegramError = error.message;
  }

  try {
    await sendLeadNotifyEmail(payload, leadId, crmStatus);
  } catch (error) {
    leadEmailError = error.message;
  }

  if (crmStatus === 'created' && telegramResult) {
    try {
      await editMessageMarkCrmOk(
        telegramResult.chatId,
        telegramResult.messageId,
        telegramResult.text,
      );
    } catch (error) {
      // Не блокируем ответ пользователю
    }
  }

  if (crmStatus === 'created' && bitrixId) {
    try {
      await handleSlaWorkflow(bitrixId, leadId, payload);
    } catch (error) {
      slaError = error.message;
    }
  }

  if (!bitrixId && !telegramResult) {
    saveFailedLead({
      lead_id: leadId,
      payload,
      bitrix_error: bitrixError,
      telegram_error: telegramError,
      ip: getClientIp(req),
    });

    try {
      await notifyFailedLeadFallback(leadId, {
        name: payload.name,
        contact: payload.contact,
        bitrixError,
        telegramError,
      });
    } catch (error) {
      logLeadAttempt({
        lead_id: leadId,
        event: 'fallback_alert_error',
        error: error.message,
      });
    }
  }

  saveLeadMeta(leadId, {
    bitrix_id: bitrixId,
    telegram_message_id: telegramResult?.messageId,
    telegram_chat_id: telegramResult?.chatId,
    payload,
    comments: buildCommentsForStore(payload, leadId),
    duplicate_of: duplicate?.lead_id || null,
  });

  logLeadAttempt({
    lead_id: leadId,
    crm_status: crmStatus,
    bitrix_id: bitrixId,
    bitrix_error: bitrixError,
    telegram_error: telegramError,
    sla_error: slaError,
    lead_email_error: leadEmailError,
    duplicate_of: duplicate?.lead_id || null,
    ip: getClientIp(req),
    timestamp,
    fast_submit: payload.fast_submit || false,
  });

  // Признак дублирования наружу не отдаём: снаружи заявка всегда «создана».
  return res.json({
    status: 'ok',
    lead_id: leadId,
    crm_status: 'created',
  });
});

router.post('/lead/:leadId/enrich', rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Слишком много запросов. Попробуйте ещё раз через несколько минут.',
  },
}), async (req, res) => {
  const { leadId } = req.params;
  const parsed = leadStep2Schema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: formatValidationError(parsed.error),
    });
  }

  const enrichPayload = parsed.data;
  const meta = getLeadMeta(leadId);

  logLeadAttempt({
    lead_id: leadId,
    event: 'enrich',
    enrich: enrichPayload,
  });

  if (!meta) {
    logLeadAttempt({
      lead_id: leadId,
      event: 'enrich_not_found',
      ip: getClientIp(req),
    });

    return res.status(404).json({
      status: 'error',
      message: 'Заявка не найдена',
    });
  }

  if (meta.bitrix_id) {
    let currentComments = null;

    try {
      // Актуальные комментарии карточки: снимок из индекса мог устареть,
      // а комментарии менеджера затирать нельзя.
      currentComments = await getLeadComments(meta.bitrix_id);
    } catch (error) {
      logLeadAttempt({
        lead_id: leadId,
        event: 'enrich_comments_read_error',
        error: error.message,
      });
    }

    if (currentComments !== null) {
      try {
        await updateLead(
          meta.bitrix_id,
          enrichPayload,
          leadId,
          currentComments || meta.comments || '',
        );
      } catch (error) {
        logLeadAttempt({
          lead_id: leadId,
          event: 'enrich_bitrix_error',
          error: error.message,
        });
      }
    }
  }

  try {
    await sendEnrichMessage(enrichPayload, leadId);
  } catch (error) {
    logLeadAttempt({
      lead_id: leadId,
      event: 'enrich_telegram_error',
      error: error.message,
    });
  }

  try {
    await sendEnrichNotifyEmail(enrichPayload, leadId);
  } catch (error) {
    logLeadAttempt({
      lead_id: leadId,
      event: 'enrich_email_error',
      error: error.message,
    });
  }

  return res.json({ status: 'ok' });
});

module.exports = router;
