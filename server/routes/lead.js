const express = require('express');
const rateLimit = require('express-rate-limit');

const { generateLeadId, generateHoneypotLeadId } = require('../lib/leadId');
const {
  leadStep1Schema,
  leadStep2Schema,
  formatValidationError,
} = require('../lib/validation');
const {
  sendLeadMessage,
  sendEnrichMessage,
  notifyFailedLeadFallback,
  notifyManagerNewTask,
} = require('../lib/telegram');
const { logLeadAttempt } = require('../lib/logger');
const { saveFailedLead } = require('../lib/fallbackStore');
const { saveLeadMeta, getLeadMeta } = require('../lib/leadStore');
const { findRecent, upsert } = require('../lib/contactsIndex');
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
  let telegramResult = null;
  let telegramError = null;
  let leadEmailError = null;
  let emailSent = false;
  let managerNotifyError = null;

  const duplicate = findRecent(payload.contact);
  const isDuplicate = Boolean(duplicate);

  // Индекс контактов локальный: повтор за 30 дней помечаем, но письмо
  // и Telegram всё равно отправляем с новым lead_id этой попытки.
  if (!isDuplicate) {
    upsert(payload.contact, { lead_id: leadId });
  }

  try {
    telegramResult = await sendLeadMessage(payload, leadId, isDuplicate);
  } catch (error) {
    telegramError = error.message;
  }

  try {
    const emailResult = await sendLeadNotifyEmail(payload, leadId, isDuplicate);
    emailSent = Boolean(emailResult);
  } catch (error) {
    leadEmailError = error.message;
  }

  if (!isDuplicate) {
    try {
      await notifyManagerNewTask(payload, leadId);
    } catch (error) {
      managerNotifyError = error.message;
    }
  }

  if (!telegramResult && !emailSent) {
    saveFailedLead({
      lead_id: leadId,
      payload,
      telegram_error: telegramError,
      lead_email_error: leadEmailError,
      ip: getClientIp(req),
    });

    try {
      await notifyFailedLeadFallback(leadId, {
        name: payload.name,
        contact: payload.contact,
        telegramError,
        emailError: leadEmailError,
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
    telegram_message_id: telegramResult?.messageId,
    telegram_chat_id: telegramResult?.chatId,
    payload,
    duplicate_of: duplicate?.lead_id || null,
  });

  logLeadAttempt({
    lead_id: leadId,
    is_duplicate: isDuplicate,
    telegram_error: telegramError,
    lead_email_error: leadEmailError,
    manager_notify_error: managerNotifyError,
    duplicate_of: duplicate?.lead_id || null,
    ip: getClientIp(req),
    timestamp,
    fast_submit: payload.fast_submit || false,
  });

  // Признак дублирования наружу не отдаём: снаружи заявка всегда принята.
  return res.json({
    status: 'ok',
    lead_id: leadId,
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
