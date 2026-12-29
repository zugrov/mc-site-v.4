'use strict';

const { it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

it('лендинги, Premium и шаблон блога используют один контракт заявки', () => {
  const pages = ['blog-app/scripts/journal.html', 'premium/index.html', 'index.html'];
  for (const [, slug] of read('sitemap.xml').matchAll(/<loc>https:\/\/maxima-consulting\.ru\/([a-z0-9-]+)<\/loc>/g)) {
    pages.push(slug + '.html');
  }
  for (const page of pages) {
    const html = read(page);
    const forms = html.match(/<form\b[^>]*data-lead-form[\s\S]*?<\/form>/g) || [];
    assert.equal(forms.length, 1, page);
    const [form] = forms;
    assert.match(form, /<form[^>]+method="post"[^>]+action="\/api\/lead"[^>]+data-stepped/, page);
    assert.equal(form.match(/<fieldset\b/g)?.length, 3, page);
    assert.match(form, /name="question"[^>]*minlength="10"[^>]*maxlength="500"/, page);
    assert.match(form, /name="consent_pdn"[^>]*required/, page);
    assert.match(form, /name="consent_marketing"/, page);
    assert.doesNotMatch(form, /<input[^>]*\bchecked|name="consent_marketing"[^>]*required/, page);
    assert.match(form, /id="next"[^>]*disabled/, page);
    assert.equal(form.includes('name="product" value="premium"'), page === 'premium/index.html', page);
    assert.equal(form.includes('data-product="premium"'), page === 'premium/index.html', page);
    for (const file of ['assets/lead-form.js', 'assets/cutaway/site.js', 'assets/cookie-consent.js']) {
      const hash = createHash('sha256').update(read(file)).digest('hex').slice(0, 12);
      assert.ok(html.includes('src="/' + file + '?v=' + hash + '"'), page + ': ' + file);
    }
  }
});

it('промежуточные шаги не отправляют заявку; ошибка API не считается успехом', async () => {
  const events = {}, calls = [];
  const fields = [
    { name: 'industry', value: 'clinic' },
    { name: 'question', value: 'Загрузка кабинетов' },
    { name: 'consent_pdn', type: 'checkbox', checked: true },
    { name: 'consent_marketing', type: 'checkbox', checked: false },
    { name: 'utm_campaign', value: '' },
  ];
  const form = {
    dataset: { stepped: '' },
    querySelector: (selector) => fields.find((field) => selector === '[name="' + field.name + '"]'),
    querySelectorAll: () => fields,
    addEventListener: (name) => { assert.notEqual(name, 'submit'); },
  };
  const location = new URL('https://maxima-consulting.ru/?utm_campaign=clinic');
  vm.runInNewContext(read('assets/lead-form.js'), {
    URLSearchParams, window: { location },
    document: {
      addEventListener: (name, callback) => { events[name] = callback; },
      querySelectorAll: (selector) => selector === '[data-lead-form]' ? [form] : [],
    },
    fetch: async (url, opts) => {
      calls.push({ url, method: opts.method, data: JSON.parse(opts.body) });
      return { ok: true, json: async () => ({ status: 'ok' }) }; // Нет номера заявки
    },
  });
  events.DOMContentLoaded();
  assert.equal(calls.length, 0);
  await assert.rejects(form.submitLead({ industry: 'services', question: 'Клиника. Загрузка кабинетов' }), /Не получилось отправить/);
  assert.equal(calls.length, 1);
  const [{ url, method, data }] = calls;
  assert.equal(url, '/api/lead');
  assert.equal(method, 'POST');
  assert.equal(data.utm_campaign, 'clinic');
  assert.equal(data.industry, 'services');
  assert.equal(data.question, 'Клиника. Загрузка кабинетов');
  assert.equal(data.consent_pdn, true);
  assert.equal(data.consent_marketing, false);
  assert.equal(data.client_id_missing, true);
});
