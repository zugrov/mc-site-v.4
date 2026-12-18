const { label } = require('./validation');

const TIMEOUT_MS = Number(process.env.EXTERNAL_TIMEOUT_MS) || 5000;

function getTelegramConfig() {
  return {
    token: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID,
  };
}

async function telegramRequest(method, body) {
  const { token } = getTelegramConfig();
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN не настроен');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = await response.json();
    if (!data.ok) {
      throw new Error(data.description || 'Telegram API error');
    }

    return data.result;
  } finally {
    clearTimeout(timer);
  }
}

function buildLeadMessage(payload, leadId, crmStatus) {
  const statusLine = crmStatus === 'created'
    ? '✅ создана'
    : crmStatus === 'duplicate'
      ? '↻ дубль контакта'
      : '⚠ ошибка записи — завести вручную';

  const lines = [
    payload.product === 'premium'
      ? `ПРЕМИУМ · Новая заявка [lead_id: ${leadId}]`
      : `Новая заявка [lead_id: ${leadId}]`,
    `Имя: ${payload.name}`,
    `Контакт: ${payload.contact}`,
    `Роль: ${label('role', payload.role)}`,
    `Отрасль: ${label('industry', payload.industry)}`,
    `Выручка: ${label('revenue', payload.revenue)}`,
    `Вопрос: ${payload.question}`,
    `Срочность: ${label('urgency', payload.urgency)}`,
    `Источник: ${payload.utm_source || '—'}/${payload.utm_medium || '—'}`,
    `Кампания: ${payload.utm_campaign || '—'}`,
    `utm_content: ${payload.utm_content || '—'}`,
    `utm_term: ${payload.utm_term || '—'}`,
    `yclid: ${payload.yclid || '—'}`,
    `Рассылка: ${payload.consent_marketing ? 'да' : 'нет'}`,
    `Страница: ${payload.landing_url || '—'}`,
    `Время: ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`,
    `Статус CRM: ${statusLine}`,
  ];

  if (payload.product === 'premium') {
    lines.splice(1, 0, 'Продукт: maxima premium');
  }

  return lines.join('\n');
}

async function sendLeadMessage(payload, leadId, crmStatus) {
  const { chatId } = getTelegramConfig();
  if (!chatId) {
    throw new Error('TELEGRAM_CHAT_ID не настроен');
  }

  const text = buildLeadMessage(payload, leadId, crmStatus);
  const result = await telegramRequest('sendMessage', {
    chat_id: chatId,
    text,
  });

  return {
    messageId: result.message_id,
    chatId: result.chat.id,
    text,
  };
}

async function editMessageMarkCrmOk(chatId, messageId, originalText) {
  const updatedText = originalText.replace(
    /Статус CRM: .+/,
    'Статус CRM: ✅ создана',
  );

  await telegramRequest('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: updatedText,
  });
}

async function sendEnrichMessage(payload, leadId) {
  const { chatId } = getTelegramConfig();
  if (!chatId) {
    throw new Error('TELEGRAM_CHAT_ID не настроен');
  }

  const lines = [`Дозаполнение заявки [lead_id: ${leadId}]`];

  if (payload.legal_form) {
    lines.push(`Юрлицо/режим: ${label('legal_form', payload.legal_form)}`);
  }
  if (payload.sku_count) {
    lines.push(`SKU: ${label('sku_count', payload.sku_count)}`);
  }
  if (payload.accounting_system) {
    lines.push(`Учёт: ${label('accounting_system', payload.accounting_system)}`);
  }
  if (payload.data_availability) {
    lines.push(`Выгрузки: ${label('data_availability', payload.data_availability)}`);
  }
  if (payload.decision_maker) {
    lines.push(`Решение: ${label('decision_maker', payload.decision_maker)}`);
  }
  if (payload.desired_start) {
    lines.push(`Срок: ${label('desired_start', payload.desired_start)}`);
  }
  if (payload.how_found) {
    lines.push(`Источник: ${label('how_found', payload.how_found)}`);
  }
  if (payload.budget) {
    lines.push(`Бюджет: ${label('budget', payload.budget)}`);
  }
  if (payload.consent_recording) {
    lines.push('Согласие на запись: да');
  }

  await telegramRequest('sendMessage', {
    chat_id: chatId,
    text: lines.join('\n'),
  });
}

async function sendToChat(chatId, text) {
  if (!chatId) {
    return null;
  }

  return telegramRequest('sendMessage', {
    chat_id: chatId,
    text,
  });
}

async function notifyFailedLeadFallback(leadId, details) {
  const chatId = process.env.TELEGRAM_FALLBACK_ALERT_CHAT_ID;
  if (!chatId) {
    throw new Error('TELEGRAM_FALLBACK_ALERT_CHAT_ID не настроен');
  }

  const text = [
    '⚠ Заявка не попала ни в Bitrix, ни в основной Telegram',
    `lead_id: ${leadId}`,
    `Имя: ${details.name || '—'}`,
    `Контакт: ${details.contact || '—'}`,
    `Bitrix: ${details.bitrixError || '—'}`,
    `Telegram: ${details.telegramError || '—'}`,
    'Резервная копия: server/data/failed-leads.log',
  ].join('\n');

  return sendToChat(chatId, text);
}

async function notifyManagerNewTask(payload, leadId, deadlineIso) {
  const chatId = process.env.TELEGRAM_MANAGER_CHAT_ID;
  if (!chatId) {
    return null;
  }

  const text = [
    `Новая задача на первый контакт [lead_id: ${leadId}]`,
    `Имя: ${payload.name}`,
    `Контакт: ${payload.contact}`,
    `Вопрос: ${payload.question}`,
    `Дедлайн SLA: ${new Date(deadlineIso).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`,
  ].join('\n');

  return sendToChat(chatId, text);
}

async function notifySlaEscalation(task) {
  const chatId = process.env.TELEGRAM_ESCALATION_CHAT_ID || process.env.TELEGRAM_CHAT_ID;
  if (!chatId) {
    throw new Error('TELEGRAM_ESCALATION_CHAT_ID не настроен');
  }

  const text = [
    '⚠ SLA просрочен: первый контакт не выполнен',
    `lead_id: ${task.lead_id}`,
    `Задача Bitrix: ${task.bitrix_task_id || '—'}`,
    `Дедлайн: ${new Date(task.deadline).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`,
    `Имя: ${task.name || '—'}`,
  ].join('\n');

  return sendToChat(chatId, text);
}

function buildWelcomeMessage(pageLabel, sourceCampaign) {
  if (sourceCampaign === 'premium') {
    return [
      'Здравствуйте! Это maxima premium.',
      'Вы перешли со страницы Премиум.',
      '',
      'Напишите в двух словах: сколько у вас точек, какие системы учёта и что беспокоит в деньгах. Я договорюсь с вами о закрытой встрече на 30 минут под NDA.',
    ].join('\n');
  }

  return [
    'Здравствуйте! Это Maxima Consulting.',
    `Вы перешли по ссылке с ${pageLabel}.`,
    '',
    'Расскажите в двух словах, какая у вас задача — финансовая диагностика, вопрос',
    'по НДС-2026, управленческий учёт или что-то другое? Я передам ваш запрос',
    'менеджеру, и мы свяжемся с вами в ближайшее время.',
  ].join('\n');
}

async function sendWelcomeMessage(chatId, pageLabel, sourceCampaign) {
  const text = buildWelcomeMessage(pageLabel, sourceCampaign);
  return telegramRequest('sendMessage', {
    chat_id: chatId,
    text,
  });
}

function buildDialogNotification(payload, leadId, crmStatus) {
  const statusLine = crmStatus === 'created'
    ? '✅ создана'
    : crmStatus === 'duplicate'
      ? '↻ обновлена (дубль контакта)'
      : '⚠ ошибка записи — завести вручную';

  return [
    payload.source_campaign === 'premium'
      ? `ПРЕМИУМ · Новый Telegram-диалог [lead_id: ${leadId}]`
      : `Новый Telegram-диалог [lead_id: ${leadId}]`,
    `Имя: ${payload.name || '—'}`,
    `Telegram: ${payload.telegram || payload.contact || '—'}`,
    `source_campaign: ${payload.source_campaign || 'direct_unknown'}`,
    `Источник: ${payload.utm_source || '—'}/${payload.utm_medium || '—'}`,
    `Кампания: ${payload.utm_campaign || '—'}`,
    `Страница: ${payload.landing_url || '—'}`,
    `Сообщение: ${payload.first_message || '—'}`,
    `Время: ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`,
    `Статус CRM: ${statusLine}`,
  ].join('\n');
}

async function notifyManagerNewDialog(payload, leadId, crmStatus) {
  const { chatId } = getTelegramConfig();
  if (!chatId) {
    throw new Error('TELEGRAM_CHAT_ID не настроен');
  }

  const text = buildDialogNotification(payload, leadId, crmStatus);
  return sendToChat(chatId, text);
}

module.exports = {
  buildLeadMessage,
  buildWelcomeMessage,
  buildDialogNotification,
  sendLeadMessage,
  editMessageMarkCrmOk,
  sendEnrichMessage,
  notifyFailedLeadFallback,
  notifyManagerNewTask,
  notifySlaEscalation,
  sendWelcomeMessage,
  notifyManagerNewDialog,
};
