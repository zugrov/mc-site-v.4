const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { describe, it, before, after, beforeEach, afterEach } = require('node:test');

// Изолированный каталог данных: тесты не трогают боевой server/data.
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lead-limits-'));
process.env.LEAD_DATA_DIR = DATA_DIR;

process.env.BITRIX24_WEBHOOK_URL = 'https://example.invalid/rest/1/token/crm.lead.add.json';
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_CHAT_ID = '111';
process.env.EXTERNAL_TIMEOUT_MS = '1000';
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.RESEND_API_KEY;

const app = require('../index');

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

describe('Лимит заявок', { concurrency: 1 }, () => {
  let server;
  let port;
  let originalFetch;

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
    originalFetch = global.fetch;
    global.fetch = async (url, options) => {
      const body = options && options.body ? JSON.parse(options.body) : {};
      const target = String(url);

      if (target.includes('api.telegram.org')) {
        return {
          ok: true,
          json: async () => ({ ok: true, result: { message_id: 5, chat: { id: 111 } } }),
        };
      }

      if (target.includes('crm.lead.add')) {
        return { ok: true, json: async () => ({ result: 777 }) };
      }

      if (target.includes('crm.lead.get')) {
        return { ok: true, json: async () => ({ result: { ID: 777, COMMENTS: 'комментарий менеджера' } }) };
      }

      if (target.includes('crm.lead.update') || target.includes('tasks.task.add')) {
        return { ok: true, json: async () => ({ result: body.fields ? { id: 9 } : 777 }) };
      }

      return { ok: true, json: async () => ({ result: 777 }) };
    };
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('невалидные формы не расходуют квоту', async () => {
    const ip = '10.5.0.1';
    const statuses = [];

    for (let i = 0; i < 15; i += 1) {
      const response = await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip,
        body: { name: 'Иван', contact: 'не-контакт' },
      });
      statuses.push(response.status);
    }

    assert.ok(statuses.every((status) => status === 400), 'все запросы должны быть 400');
    assert.equal(statuses.includes(429), false, 'квота не должна расходоваться');
  });

  it('после невалидных форм доступны все 10 валидных заявок', async () => {
    const ip = '10.5.0.2';

    for (let i = 0; i < 12; i += 1) {
      const response = await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip,
        body: { name: 'Иван', contact: 'не-контакт' },
      });
      assert.equal(response.status, 400);
    }

    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      const response = await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip,
        body: validPayload(`@limituser${i}`),
      });
      statuses.push(response.status);
    }

    assert.deepEqual(statuses.slice(0, 10), new Array(10).fill(200));
    assert.equal(statuses[10], 429);
  });

  it('honeypot-запросы не расходуют квоту', async () => {
    const ip = '10.5.0.3';

    for (let i = 0; i < 15; i += 1) {
      const response = await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip,
        body: { middle_name: 'bot' },
      });
      assert.equal(response.status, 200);
      assert.equal(response.json.crm_status, 'created');
      assert.equal(response.json.lead_id.startsWith('fake-'), false);
    }

    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      const response = await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip,
        body: validPayload(`@honeypotuser${i}`),
      });
      statuses.push(response.status);
    }

    assert.deepEqual(statuses.slice(0, 10), new Array(10).fill(200));
    assert.equal(statuses[10], 429);
  });

  it('текст ошибки лимита предлагает повторить через 10 минут', async () => {
    const ip = '10.5.0.4';

    for (let i = 0; i < 10; i += 1) {
      await request(port, {
        method: 'POST',
        urlPath: '/api/lead',
        ip,
        body: validPayload(`@limitmsg${i}`),
      });
    }

    const response = await request(port, {
      method: 'POST',
      urlPath: '/api/lead',
      ip,
      body: validPayload('@limitmsg10'),
    });

    assert.equal(response.status, 429);
    assert.match(response.json.message, /10 минут/);
    assert.equal(/через минуту/.test(response.json.message), false);
  });
});
