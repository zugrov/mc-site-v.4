const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { describe, it, before, after, beforeEach, afterEach } = require('node:test');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lead-attr-'));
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

const RUN = String(Date.now()).slice(-6);
function phone(n) {
  const area = `9${String(n).padStart(2, '0')}`;
  return `+7 (${area}) ${RUN.slice(0, 3)}-${RUN.slice(3, 5)}-${RUN.slice(5)}${n % 10}`;
}

function payload(contact, extra = {}) {
  return {
    name: 'Тест Тестович',
    contact,
    role: 'owner',
    industry: 'trade',
    revenue: '20_60',
    urgency: 'month',
    question: 'Нужен разбор ставки НДС на наших цифрах за квартал',
    consent_pdn: true,
    middle_name: '',
    landing_url: 'https://maxima-consulting.ru/uslugi',
    referrer: 'https://yandex.ru/',
    utm_source: 'yandex',
    utm_medium: 'cpc',
    utm_campaign: 'nds-2026',
    utm_content: 'banner-a',
    utm_term: 'ндс усн',
    utm_campaign_name: 'Поиск НДС',
    yclid: '1234567890',
    client_id: '1700000000000000001',
    ...extra,
  };
}

function request(port, body, ip) {
  const raw = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      method: 'POST',
      path: '/api/lead',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(raw),
        'X-Forwarded-For': ip,
      },
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, json: text ? JSON.parse(text) : null });
      });
    });
    req.on('error', reject);
    req.write(raw);
    req.end();
  });
}

function bitrixComments(calls) {
  const call = calls.find((item) => String(item.url).includes('crm.lead.add'));
  assert.ok(call, 'нет вызова Bitrix');
  return call.body.fields.COMMENTS;
}

function telegramText(calls) {
  const call = calls.find((item) => String(item.url).includes('api.telegram.org'));
  assert.ok(call, 'нет вызова Telegram');
  return call.body.text;
}

describe('UTM, yclid и согласие на рассылку', () => {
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

  beforeEach(() => {
    calls.length = 0;
    originalFetch = global.fetch;
    global.fetch = async (url, options) => {
      const body = options && options.body ? JSON.parse(options.body) : {};
      calls.push({ url: String(url), body });
      if (String(url).includes('api.telegram.org')) {
        return {
          ok: true,
          json: async () => ({ ok: true, result: { message_id: 9, chat: { id: 111 } } }),
        };
      }
      return { ok: true, json: async () => ({ result: 5150 }) };
    };
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('пробрасывает UTM и yclid в Bitrix и Telegram', async () => {
    const body = payload(phone(1));
    const response = await request(port, body, '10.9.0.1');
    assert.equal(response.status, 200);
    assert.equal(response.json.status, 'ok');

    const comments = bitrixComments(calls);
    assert.match(comments, /utm_source: yandex/);
    assert.match(comments, /utm_medium: cpc/);
    assert.match(comments, /utm_campaign: nds-2026/);
    assert.match(comments, /utm_content: banner-a/);
    assert.match(comments, /utm_term: ндс усн/);
    assert.match(comments, /yclid: 1234567890/);
    assert.match(comments, /Согласие на рассылку: нет/);

    const text = telegramText(calls);
    assert.match(text, /Источник: yandex\/cpc/);
    assert.match(text, /Кампания: nds-2026/);
    assert.match(text, /utm_content: banner-a/);
    assert.match(text, /utm_term: ндс усн/);
    assert.match(text, /yclid: 1234567890/);
    assert.match(text, /Рассылка: нет/);
  });

  it('consent_marketing: нет поля и false — отказ, true — согласие', async () => {
    const missing = leadStep1Schema.safeParse(payload(phone(2)));
    assert.equal(missing.success, true);
    assert.equal(missing.data.consent_marketing, false);

    const refused = leadStep1Schema.safeParse(payload(phone(2), { consent_marketing: false }));
    assert.equal(refused.success, true);
    assert.equal(refused.data.consent_marketing, false);

    const accepted = await request(
      port,
      payload(phone(3), { consent_marketing: true }),
      '10.9.0.3',
    );
    assert.equal(accepted.status, 200);
    assert.match(bitrixComments(calls), /Согласие на рассылку: да/);
    assert.match(telegramText(calls), /Рассылка: да/);
  });

  it('отклоняет невалидный тип согласия на рассылку и не зовёт внешние API', async () => {
    for (const value of ['true', 'false', 'on', 'yes', '', 1, 0, null]) {
      calls.length = 0;
      const response = await request(
        port,
        payload(phone(4), { consent_marketing: value }),
        '10.9.0.4',
      );
      assert.equal(response.status, 400, `consent_marketing=${JSON.stringify(value)}`);
      assert.equal(calls.length, 0);
    }
  });

  it('слишком длинные UTM и yclid отклоняются, consent_pdn остаётся строгим', async () => {
    const long = 'x'.repeat(201);
    for (const field of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'yclid']) {
      const response = await request(
        port,
        payload(phone(5), { [field]: long }),
        '10.9.0.5',
      );
      assert.equal(response.status, 400, field);
    }
    const term = await request(
      port,
      payload(phone(5), { utm_term: 'y'.repeat(501) }),
      '10.9.0.6',
    );
    assert.equal(term.status, 400);

    calls.length = 0;
    const noConsent = await request(
      port,
      payload(phone(6), { consent_pdn: false, consent_marketing: true }),
      '10.9.0.7',
    );
    assert.equal(noConsent.status, 400);
    assert.match(noConsent.json.message, /согласие на обработку/i);
    assert.equal(calls.length, 0);
  });
});

describe('sessionStorage меток в lead-form.js', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '..', '..', 'assets', 'lead-form.js'),
    'utf8',
  );

  function openPage(search) {
    const store = new Map();
    const sessionStorage = {
      getItem(key) {
        return store.has(key) ? store.get(key) : null;
      },
      setItem(key, value) {
        store.set(key, String(value));
      },
    };
    const listeners = {};
    const fields = {};
    [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
      'utm_campaign_name',
      'yclid',
      'client_id',
      'landing_url',
      'referrer',
      'client_id_missing',
    ].forEach((name) => {
      fields[name] = { name, value: '' };
    });
    const form = {
      dataset: {},
      querySelector(selector) {
        const match = String(selector).match(/name="([^"]+)"/);
        return match ? fields[match[1]] || null : null;
      },
    };
    const document = {
      referrer: 'https://yandex.ru/',
      addEventListener(type, fn) {
        if (!listeners[type]) {
          listeners[type] = [];
        }
        listeners[type].push(fn);
      },
      querySelectorAll(selector) {
        return selector === '[data-lead-form]' ? [form] : [];
      },
    };
    const window = {
      location: {
        search,
        href: `https://maxima-consulting.ru/${search}`,
      },
    };
    const context = {
      window,
      document,
      sessionStorage,
      URLSearchParams,
      console,
      setTimeout,
      clearTimeout,
      Date,
      Number,
      JSON,
      Object,
      Math,
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    function fill() {
      listeners['mc:consent-accepted'].forEach((fn) => fn());
    }
    return { window, fields, fill };
  }

  it('переносит UTM и yclid на следующую страницу той же вкладки', () => {
    const page = openPage(
      '?utm_source=yandex&utm_medium=cpc&utm_campaign=nds'
      + '&utm_content=ad&utm_term=nds+usn&yclid=yclid-1',
    );
    page.fill();
    assert.equal(page.fields.utm_source.value, 'yandex');
    assert.equal(page.fields.utm_medium.value, 'cpc');
    assert.equal(page.fields.utm_campaign.value, 'nds');
    assert.equal(page.fields.utm_content.value, 'ad');
    assert.equal(page.fields.utm_term.value, 'nds usn');
    assert.equal(page.fields.yclid.value, 'yclid-1');

    page.window.location.search = '';
    page.window.location.href = 'https://maxima-consulting.ru/premium/';
    Object.values(page.fields).forEach((field) => {
      field.value = '';
    });
    page.fill();
    assert.equal(page.fields.utm_source.value, 'yandex');
    assert.equal(page.fields.utm_term.value, 'nds usn');
    assert.equal(page.fields.yclid.value, 'yclid-1');

    page.window.location.search = '?utm_source=vk';
    page.window.location.href = 'https://maxima-consulting.ru/?utm_source=vk';
    page.fill();
    assert.equal(page.fields.utm_source.value, 'vk');
    assert.equal(page.fields.yclid.value, 'yclid-1');
    assert.equal(page.fields.utm_medium.value, 'cpc');
  });
});
