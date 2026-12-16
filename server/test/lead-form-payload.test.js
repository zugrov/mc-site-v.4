const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { describe, it, before, after, beforeEach, afterEach } = require('node:test');

// Изолированный каталог данных: тесты не делят server/data с другими файлами.
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lead-form-'));
process.env.LEAD_DATA_DIR = DATA_DIR;

process.env.BITRIX24_WEBHOOK_URL = 'https://example.invalid/rest/1/token/crm.lead.add.json';
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_CHAT_ID = '111';
process.env.TELEGRAM_FALLBACK_ALERT_CHAT_ID = '222';
process.env.EXTERNAL_TIMEOUT_MS = '1000';
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.RESEND_API_KEY;

const { leadStep1Schema } = require('../lib/validation');
const app = require('../index');

// Каждый запуск берёт новые номера: server/data хранит индекс контактов,
// а повтор того же контакта даёт crm_status "duplicate".
const RUN = String(Date.now()).slice(-6);
function phone(n) {
  const area = `9${String(n).padStart(2, '0')}`;
  return `+7 (${area}) ${RUN.slice(0, 3)}-${RUN.slice(3, 5)}-${RUN.slice(5)}${n % 10}`;
}

// Поля, которые assets/lead-form.js собирает из скрытых input и полей формы.
// Старый клиент отправлял client_id_missing пустой строкой, новый — не отправляет вовсе.
function tracking(extra = {}) {
  return {
    middle_name: '',
    utm_source: '',
    utm_medium: '',
    utm_campaign: '',
    utm_content: '',
    utm_term: '',
    utm_campaign_name: '',
    yclid: '',
    client_id: '1700000000000000000',
    referrer: '',
    ...extra,
  };
}

function answers(extra = {}) {
  return {
    name: 'Тест Тестович',
    role: 'owner',
    industry: 'services',
    revenue: 'under_20',
    urgency: 'researching',
    question: 'Тестовый вопрос для проверки формы, без отправки на прод',
    consent_pdn: true,
    ...extra,
  };
}

function premiumPayload(contact, extra = {}) {
  return {
    ...tracking({ landing_url: 'https://maxima-consulting.ru/premium/', product: 'premium' }),
    ...answers({ contact }),
    ...extra,
  };
}

function plainPayload(contact, extra = {}) {
  return {
    ...tracking({ landing_url: 'https://maxima-consulting.ru/' }),
    ...answers({ contact }),
    ...extra,
  };
}

function request(port, { urlPath, body, ip }) {
  const payload = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      method: 'POST',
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
        resolve({ status: res.statusCode, json: raw ? JSON.parse(raw) : null });
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

describe('Форма заявки: реальная нагрузка с клиента', { concurrency: 1 }, () => {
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
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
  });

  // Telegram и Bitrix подменены: наружу ничего не уходит.
  beforeEach(() => {
    calls.length = 0;
    originalFetch = global.fetch;
    global.fetch = async (url, options) => {
      const body = options && options.body ? JSON.parse(options.body) : {};
      calls.push({ url: String(url), body });
      if (String(url).includes('api.telegram.org')) {
        return {
          ok: true,
          json: async () => ({ ok: true, result: { message_id: 7, chat: { id: 111 } } }),
        };
      }
      return { ok: true, json: async () => ({ result: 4242 }) };
    };
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('client_id_missing: пустая строка = «не передано», true/"true"/"false" принимаются', () => {
    const base = premiumPayload(phone(1));

    const empty = leadStep1Schema.safeParse({ ...base, client_id_missing: '' });
    assert.equal(empty.success, true);
    assert.equal(empty.data.client_id_missing, undefined);

    assert.equal(leadStep1Schema.safeParse({ ...base, client_id_missing: true }).data.client_id_missing, true);
    assert.equal(leadStep1Schema.safeParse({ ...base, client_id_missing: 'true' }).data.client_id_missing, true);
    assert.equal(leadStep1Schema.safeParse({ ...base, client_id_missing: 'false' }).data.client_id_missing, false);
    assert.equal(leadStep1Schema.safeParse(base).success, true);
  });

  it('валидация не ослаблена: чужие значения client_id_missing и строка вместо согласия отклоняются', () => {
    const base = premiumPayload(phone(2));
    for (const value of ['yes', 'on', 'TRUE', 1, null]) {
      const result = leadStep1Schema.safeParse({ ...base, client_id_missing: value });
      assert.equal(result.success, false, `client_id_missing=${JSON.stringify(value)}`);
    }
    for (const value of ['on', 'true', '', false, undefined]) {
      const result = leadStep1Schema.safeParse({ ...base, consent_pdn: value });
      assert.equal(result.success, false, `consent_pdn=${JSON.stringify(value)}`);
    }
    assert.equal(leadStep1Schema.safeParse({ ...base, fast_submit: '' }).success, false);
  });

  it('POST /api/lead: заявка Премиум с новым клиентом (без client_id_missing)', async () => {
    const response = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.0.1',
      body: premiumPayload(phone(3)),
    });
    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');
    assert.equal(response.json.crm_status, 'created');
    assert.ok(calls.some((call) => call.url.includes('api.telegram.org')));
  });

  it('POST /api/lead: заявка Премиум со старым клиентом (client_id_missing: "") из кэша браузера', async () => {
    const response = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.0.2',
      body: premiumPayload(phone(4), { client_id_missing: '' }),
    });
    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');
    assert.equal(response.json.crm_status, 'created');
  });

  it('POST /api/lead: заявка с обычной страницы, оба варианта клиента', async () => {
    const fresh = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.0.3',
      body: plainPayload(phone(5)),
    });
    assert.equal(fresh.status, 200);
    assert.equal(fresh.json.status, 'ok');

    const cached = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.0.4',
      body: plainPayload(phone(6), { client_id_missing: '' }),
    });
    assert.equal(cached.status, 200);
    assert.equal(cached.json.status, 'ok');
  });

  it('POST /api/lead: Метрика не ответила за 2 секунды — client_id_missing: true проходит', async () => {
    const response = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.0.5',
      body: premiumPayload(phone(7), { client_id: '', client_id_missing: true }),
    });
    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');
  });

  it('POST /api/lead: без согласия 400 и никаких внешних вызовов', async () => {
    for (const [index, consent] of [false, 'on', undefined].entries()) {
      const response = await request(port, {
        urlPath: '/api/lead',
        ip: `10.2.1.${index + 1}`,
        body: premiumPayload(phone(8), { client_id_missing: '', consent_pdn: consent }),
      });
      assert.equal(response.status, 400);
      assert.equal(response.json.status, 'error');
      assert.match(response.json.message, /согласие на обработку персональных данных/);
    }
    assert.equal(calls.length, 0);
  });

  it('POST /api/lead: неизвестная строка в client_id_missing даёт 400', async () => {
    const response = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.1.9',
      body: premiumPayload(phone(9), { client_id_missing: 'yes' }),
    });
    assert.equal(response.status, 400);
    assert.equal(response.json.status, 'error');
    assert.equal(calls.length, 0);
  });

  it('POST /api/lead/:id/enrich: шаг 2 после заявки принимает булево согласие на запись', async () => {
    const created = await request(port, {
      urlPath: '/api/lead',
      ip: '10.2.2.1',
      body: plainPayload(phone(11)),
    });
    assert.equal(created.status, 200);

    const response = await request(port, {
      urlPath: `/api/lead/${created.json.lead_id}/enrich`,
      ip: '10.2.2.1',
      body: { legal_form: 'ooo_usn', budget: 'discuss', consent_recording: true },
    });
    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');
  });

  it('POST /api/lead/:id/enrich: неизвестный leadId даёт 404', async () => {
    const response = await request(port, {
      urlPath: '/api/lead/unknown-lead-p0/enrich',
      ip: '10.2.2.2',
      body: { legal_form: 'ooo_usn', budget: 'discuss', consent_recording: true },
    });
    assert.equal(response.status, 404);
    assert.equal(response.json.status, 'error');
  });
});
