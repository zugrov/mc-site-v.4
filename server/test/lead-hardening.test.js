const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { describe, it, before, after, beforeEach, afterEach } = require('node:test');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lead-harden-'));
process.env.LEAD_DATA_DIR = DATA_DIR;

process.env.BITRIX24_WEBHOOK_URL = 'https://example.invalid/rest/1/token/crm.lead.add.json';
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_CHAT_ID = '111';
process.env.EXTERNAL_TIMEOUT_MS = '1000';
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.RESEND_API_KEY;

const app = require('../index');
const { saveLeadMeta } = require('../lib/leadStore');
const { upsert } = require('../lib/contactsIndex');

function validPayload(contact) {
  return {
    name: 'Иван',
    contact,
    role: 'owner',
    industry: 'trade',
    revenue: 'under_20',
    question: 'Нужно понять, куда уходит маржа компании',
    urgency: 'researching',
    consent_pdn: true,
  };
}

function request(port, { method, urlPath, body, ip }) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      method,
      path: urlPath,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'X-Forwarded-For': ip,
      },
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = raw ? JSON.parse(raw) : null;
        } catch (error) {
          json = null;
        }
        resolve({ status: res.statusCode, json, raw });
      });
    });
    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

describe('Ответ API и дозаполнение', { concurrency: 1 }, () => {
  let server;
  let port;
  let originalFetch;
  const calls = [];

  before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    port = server.address().port;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
  });

  beforeEach(() => {
    calls.length = 0;
    originalFetch = global.fetch;
    global.fetch = async (url, options) => {
      const body = options && options.body ? JSON.parse(options.body) : {};
      const target = String(url);
      calls.push({ url: target, body });

      if (target.includes('api.telegram.org')) {
        return {
          ok: true,
          json: async () => ({ ok: true, result: { message_id: 8, chat: { id: 111 } } }),
        };
      }

      if (target.includes('crm.lead.get')) {
        return {
          ok: true,
          json: async () => ({
            result: { ID: 555, COMMENTS: 'Комментарий менеджера после создания лида' },
          }),
        };
      }

      if (target.includes('crm.lead.add')) {
        return { ok: true, json: async () => ({ result: 555 }) };
      }

      return { ok: true, json: async () => ({ result: body.fields ? { id: 4 } : 555 }) };
    };
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('дубль контакта наружу отдаёт crm_status created', async () => {
    const contact = '@dupcontact';

    upsert(contact, { lead_id: 'lead-dup-1', bitrix_id: 555 });

    const response = await request(port, {
      method: 'POST',
      urlPath: '/api/lead',
      ip: '10.6.0.1',
      body: validPayload(contact),
    });

    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');
    assert.equal(response.json.crm_status, 'created');
    assert.ok(response.json.lead_id);
    assert.equal(response.json.lead_id === 'lead-dup-1', false);

    // Признак дублирования остаётся в сообщении менеджеру в Telegram.
    const telegramCall = calls.find((call) => (
      call.url.includes('api.telegram.org') && String(call.body.chat_id) === '111'
    ));
    assert.ok(telegramCall);
    assert.match(telegramCall.body.text, /дубль/i);

    // И в логе заявок.
    const leadsLog = path.join(DATA_DIR, 'leads.log');
    const log = fs.readFileSync(leadsLog, 'utf8');
    assert.match(log, /"crm_status":"duplicate"/);
    assert.match(log, /"duplicate_of":"lead-dup-1"/);
  });

  it('dозаполнение с неизвестным leadId даёт 404 и ничего не отправляет', async () => {
    const response = await request(port, {
      method: 'POST',
      urlPath: '/api/lead/unknown-lead-id/enrich',
      ip: '10.6.0.2',
      body: { legal_form: 'ooo_usn', budget: 'discuss' },
    });

    assert.equal(response.status, 404);
    assert.equal(response.json.status, 'error');
    assert.equal(calls.length, 0, 'ни Telegram, ни письмо, ни Bitrix отправляться не должны');

    const leadsLog = fs.readFileSync(path.join(DATA_DIR, 'leads.log'), 'utf8');
    assert.match(leadsLog, /"event":"enrich_not_found"/);
  });

  it('dозаполнение дописывается к свежим комментариям карточки', async () => {
    const leadId = 'lead-enrich-1';
    saveLeadMeta(leadId, {
      bitrix_id: 555,
      payload: validPayload('@enrichcontact'),
      comments: 'Старый снимок комментариев из индекса',
    });

    const response = await request(port, {
      method: 'POST',
      urlPath: `/api/lead/${leadId}/enrich`,
      ip: '10.6.0.3',
      body: { legal_form: 'ooo_usn', budget: 'discuss' },
    });

    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');

    const updateCall = calls.find((call) => call.url.includes('crm.lead.update'));
    assert.ok(updateCall, 'ожидался вызов crm.lead.update');
    assert.match(updateCall.body.fields.COMMENTS, /Комментарий менеджера после создания лида/);
    assert.match(updateCall.body.fields.COMMENTS, /Дозаполнение/);
    assert.match(updateCall.body.fields.COMMENTS, /Юрлицо\/режим/);
    assert.equal(/Старый снимок комментариев из индекса/.test(updateCall.body.fields.COMMENTS), false);
  });

  it(' honeypot-id — обычный UUID без префикса fake-', async () => {
    const response = await request(port, {
      method: 'POST',
      urlPath: '/api/lead',
      ip: '10.6.0.4',
      body: { middle_name: 'бот' },
    });

    assert.equal(response.status, 200);
    assert.equal(response.json.crm_status, 'created');
    assert.match(
      response.json.lead_id,
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('короткий мусорный контакт не проходит валидацию', async () => {
    for (const contact of ['@', '@@', '@@@@@', '@' + 'a'.repeat(200), 't.me/', 't.me/' + 'a'.repeat(200)]) {
      const response = await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip: '10.6.0.5',
        body: validPayload(contact),
      });
      assert.equal(response.status, 400, `contact=${contact}`);
    }
  });

  it('корректный Telegram-контакт принимается', async () => {
    const response = await request(port, {
      method: 'POST',
      urlPath: '/api/lead',
      ip: '10.6.0.6',
      body: validPayload('@valid_username'),
    });

    assert.equal(response.status, 200);
    assert.equal(response.json.crm_status, 'created');
  });
});
