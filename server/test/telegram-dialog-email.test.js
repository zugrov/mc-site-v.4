const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { describe, it, beforeEach, afterEach, mock } = require('node:test');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-dialog-email-'));
process.env.LEAD_DATA_DIR = DATA_DIR;
process.env.BITRIX24_WEBHOOK_URL = 'https://example.invalid/rest/1/token/crm.lead.add.json';
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_CHAT_ID = '111';
process.env.LEAD_EMAIL_FROM = 'info@maxima-consulting.ru';
process.env.RESEND_API_KEY = 're_test';
delete process.env.LEAD_NOTIFY_TO;
delete process.env.BREVO_API_KEY;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.YANDEX_METRIKA_COUNTER_ID;
delete process.env.YANDEX_METRIKA_OAUTH_TOKEN;

const { handleTelegramDialog } = require('../lib/telegramDialog');
const { buildTelegramDialogEmailSubject } = require('../lib/leadEmail');

function dialogMessage({ chatId, userId, username, text }) {
  return {
    chat: { id: chatId },
    from: {
      id: userId,
      username,
      first_name: 'Анна',
    },
    text,
  };
}

function readLeadLogs() {
  const file = path.join(DATA_DIR, 'leads.log');
  if (!fs.existsSync(file)) {
    return [];
  }
  return fs.readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

describe('письмо по диалогу Telegram', { concurrency: 1 }, () => {
  let originalFetch;
  const calls = [];
  let resendShouldFail;

  beforeEach(() => {
    calls.length = 0;
    resendShouldFail = false;
    originalFetch = global.fetch;
    global.fetch = async (url, options) => {
      const target = String(url);
      const body = options && options.body ? JSON.parse(options.body) : {};
      calls.push({ url: target, body });

      if (target.includes('api.resend.com')) {
        if (resendShouldFail) {
          return {
            ok: false,
            status: 502,
            statusText: 'Bad Gateway',
            json: async () => ({ message: 'почтовый шлюз недоступен' }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'email-test-1' }),
        };
      }

      if (target.includes('api.telegram.org')) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            result: { message_id: 7, chat: { id: body.chat_id } },
          }),
        };
      }

      if (target.includes('example.invalid')) {
        if (target.includes('crm.lead.get')) {
          return {
            ok: true,
            json: async () => ({ result: { COMMENTS: 'Существующий комментарий' } }),
          };
        }
        if (target.includes('crm.lead.add')) {
          return { ok: true, json: async () => ({ result: 4242 }) };
        }
        if (target.includes('crm.lead.update')) {
          return { ok: true, json: async () => ({ result: true }) };
        }
      }

      throw new Error(`неожиданный внешний вызов: ${new URL(target).host}`);
    };
  });

  afterEach(() => {
    global.fetch = originalFetch;
    mock.timers.reset();
  });

  function emailCalls() {
    return calls.filter((call) => call.url.includes('api.resend.com'));
  }

  it('новый диалог с сайта шлёт письмо на grokbot-inbox', async () => {
    const result = await handleTelegramDialog(dialogMessage({
      chatId: 41001,
      userId: 41001,
      username: 'anna_fictional',
      text: 'Хочу разобрать маржу на тестовых данных',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(result.status, 'ok');
    assert.equal(result.crm_status, 'created');
    assert.equal(emailCalls().length, 1);

    const email = emailCalls()[0].body;
    const subject = buildTelegramDialogEmailSubject(result.lead_id);
    assert.equal(subject, `Обращение из Telegram с сайта [${result.lead_id}]`);
    assert.equal(email.subject, subject);
    assert.equal(email.from, 'info@maxima-consulting.ru');
    assert.deepEqual(email.to, ['maxima@mail.grokbot.com']);
    assert.match(email.text, /Анна/);
    assert.match(email.text, new RegExp(result.lead_id));
    assert.equal(email.subject.includes('Заявка с сайта'), false);
    assert.equal(email.subject.includes('Дозаполнение'), false);

    assert.ok(calls.some((call) => call.url.includes('crm.lead.add')));
    const telegramCalls = calls.filter((call) => call.url.includes('api.telegram.org'));
    assert.equal(telegramCalls.length, 2);

    const log = readLeadLogs().find((entry) => entry.lead_id === result.lead_id);
    assert.ok(log);
    assert.equal(log.lead_email_error, null);
    assert.equal(log.crm_status, 'created');
  });

  it('дубль контакта шлёт письмо с новым lead_id и пометкой дубля', async () => {
    mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });

    const first = await handleTelegramDialog(dialogMessage({
      chatId: 41002,
      userId: 41002,
      username: 'boris_fictional',
      text: 'Первое обращение с сайта',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(first.crm_status, 'created');
    assert.equal(emailCalls().length, 1);

    // Тот же чат повторно раньше 60 с не доходит до индекса контактов.
    // Сдвигаем часы, чтобы проверить дубль за 30 дней, а не короткий повтор.
    mock.timers.tick(61 * 1000);

    const second = await handleTelegramDialog(dialogMessage({
      chatId: 41002,
      userId: 41002,
      username: 'boris_fictional',
      text: 'Повторное обращение того же человека',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(second.status, 'ok');
    assert.equal(second.crm_status, 'duplicate');
    assert.notEqual(second.lead_id, first.lead_id);
    assert.equal(emailCalls().length, 2);

    const duplicateEmail = emailCalls()[1].body;
    assert.equal(
      duplicateEmail.subject,
      `Обращение из Telegram с сайта [${second.lead_id}]`,
    );
    assert.equal(duplicateEmail.from, 'info@maxima-consulting.ru');
    assert.deepEqual(duplicateEmail.to, ['maxima@mail.grokbot.com']);
    assert.match(duplicateEmail.text, /Статус CRM: ↻ обновлена \(дубль контакта\)/);
    assert.match(duplicateEmail.text, new RegExp(second.lead_id));

    assert.ok(calls.some((call) => call.url.includes('crm.lead.update')));
    const telegramCalls = calls.filter((call) => call.url.includes('api.telegram.org'));
    assert.equal(telegramCalls.length, 4);

    const log = readLeadLogs().find((entry) => entry.lead_id === second.lead_id);
    assert.ok(log);
    assert.equal(log.crm_status, 'duplicate');
    assert.equal(log.duplicate_of, first.lead_id);
    assert.equal(log.lead_email_error, null);
  });

  it('после сбоя первого письма дубль досылает письмо', async () => {
    mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });
    resendShouldFail = true;

    const first = await handleTelegramDialog(dialogMessage({
      chatId: 41004,
      userId: 41004,
      username: 'galina_fictional',
      text: 'Первое письмо не должно уйти',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(first.crm_status, 'created');
    assert.equal(emailCalls().length, 1);
    const firstLog = readLeadLogs().find((entry) => entry.lead_id === first.lead_id);
    assert.equal(firstLog.lead_email_error, 'почтовый шлюз недоступен');

    resendShouldFail = false;
    mock.timers.tick(61 * 1000);

    const second = await handleTelegramDialog(dialogMessage({
      chatId: 41004,
      userId: 41004,
      username: 'galina_fictional',
      text: 'Повтор после сбоя почты',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(second.status, 'ok');
    assert.equal(second.crm_status, 'duplicate');
    assert.equal(emailCalls().length, 2);
    assert.equal(
      emailCalls()[1].body.subject,
      `Обращение из Telegram с сайта [${second.lead_id}]`,
    );
    assert.match(emailCalls()[1].body.text, /дубль контакта/);

    const secondLog = readLeadLogs().find((entry) => entry.lead_id === second.lead_id);
    assert.equal(secondLog.lead_email_error, null);
    assert.equal(secondLog.duplicate_of, first.lead_id);
  });

  it('повтор того же чата в течение 60 секунд письмо не шлёт', async () => {
    const first = await handleTelegramDialog(dialogMessage({
      chatId: 41005,
      userId: 41005,
      username: 'denis_fictional',
      text: 'Первое обращение',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(first.crm_status, 'created');
    assert.equal(emailCalls().length, 1);

    const second = await handleTelegramDialog(dialogMessage({
      chatId: 41005,
      userId: 41005,
      username: 'denis_fictional',
      text: 'Повтор слишком скоро',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(second.status, 'ignored');
    assert.equal(second.reason, 'duplicate_update');
    assert.equal(emailCalls().length, 1);
    const bitrixCalls = calls.filter((call) => call.url.includes('example.invalid'));
    assert.equal(bitrixCalls.length, 1);
  });

  it('сбой почты при дубле не ломает Bitrix и Telegram', async () => {
    mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });

    const first = await handleTelegramDialog(dialogMessage({
      chatId: 41006,
      userId: 41006,
      username: 'elena_fictional',
      text: 'Первое обращение дошло',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(first.crm_status, 'created');
    mock.timers.tick(61 * 1000);
    resendShouldFail = true;

    const second = await handleTelegramDialog(dialogMessage({
      chatId: 41006,
      userId: 41006,
      username: 'elena_fictional',
      text: 'Повтор, почта снова недоступна',
    }), { sourceCampaign: 'site_organic' });

    assert.equal(second.status, 'ok');
    assert.equal(second.crm_status, 'duplicate');
    assert.equal(emailCalls().length, 2);
    assert.ok(calls.some((call) => call.url.includes('crm.lead.update')));
    const telegramCalls = calls.filter((call) => call.url.includes('api.telegram.org'));
    assert.equal(telegramCalls.length, 4);

    const log = readLeadLogs().find((entry) => entry.lead_id === second.lead_id);
    assert.equal(log.lead_email_error, 'почтовый шлюз недоступен');
    assert.equal(log.bitrix_error, null);
    assert.equal(log.telegram_error, null);
    assert.equal(log.bitrix_id, 4242);
  });

  it('сбой почты не ломает ответ, Bitrix и Telegram', async () => {
    resendShouldFail = true;

    const result = await handleTelegramDialog(dialogMessage({
      chatId: 41003,
      userId: 41003,
      username: 'vera_fictional',
      text: 'Проверка сбоя почтового шлюза',
    }), { sourceCampaign: 'diag_s1' });

    assert.equal(result.status, 'ok');
    assert.equal(result.crm_status, 'created');
    assert.equal(result.lead_id.length > 0, true);
    assert.equal(emailCalls().length, 1);

    assert.ok(calls.some((call) => call.url.includes('crm.lead.add')));
    const telegramCalls = calls.filter((call) => call.url.includes('api.telegram.org'));
    assert.equal(telegramCalls.length, 2);
    assert.ok(telegramCalls.some((call) => String(call.body.chat_id) === '41003'));
    assert.ok(telegramCalls.some((call) => String(call.body.chat_id) === '111'));

    const log = readLeadLogs().find((entry) => entry.lead_id === result.lead_id);
    assert.ok(log);
    assert.equal(log.lead_email_error, 'почтовый шлюз недоступен');
    assert.equal(log.bitrix_id, 4242);
    assert.equal(log.bitrix_error, null);
    assert.equal(log.telegram_error, null);
  });
});
