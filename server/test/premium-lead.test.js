const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { leadStep1Schema } = require('../lib/validation');
const {
  buildLeadMessage,
  buildWelcomeMessage,
  buildDialogNotification,
} = require('../lib/telegram');
const { buildLeadTitle, buildCommentsForStore, buildEnrichComment } = require('../lib/bitrix');
const { buildTaskTitle } = require('../lib/bitrixTasks');
const { buildLeadEmailSubject } = require('../lib/leadEmail');
const { parseStartPayload, getSourceConfig } = require('../lib/telegramSources');

function basePayload() {
  return {
    name: 'Иван',
    contact: '+7 (900) 123-45-67',
    role: 'owner',
    industry: 'trade',
    revenue: 'under_20',
    question: 'Нужно понять, куда уходит маржа компании',
    urgency: 'researching',
    consent_pdn: true,
  };
}

describe('заявка Премиум', () => {
  const leadId = 'abcd1234-0000-0000-0000-000000000000';

  it('принимает product=premium и не требует поле у обычной заявки', () => {
    const plain = leadStep1Schema.safeParse(basePayload());
    assert.equal(plain.success, true);
    assert.equal(plain.data.product, undefined);

    const premium = leadStep1Schema.safeParse({ ...basePayload(), product: 'premium' });
    assert.equal(premium.success, true);
    assert.equal(premium.data.product, 'premium');

    const empty = leadStep1Schema.safeParse({ ...basePayload(), product: '' });
    assert.equal(empty.success, false);
  });

  it('помечает Премиум и оставляет прежние тексты без product', () => {
    const plain = basePayload();
    const premium = { ...basePayload(), product: 'premium' };

    const plainMessage = buildLeadMessage(plain, leadId, 'created');
    assert.match(plainMessage, /^Новая заявка \[lead_id: abcd1234/);
    assert.equal(plainMessage.includes('ПРЕМИУМ'), false);
    assert.equal(plainMessage.includes('maxima premium'), false);

    const premiumMessage = buildLeadMessage(premium, leadId, 'created');
    assert.match(premiumMessage, /^ПРЕМИУМ · Новая заявка/);
    assert.match(premiumMessage, /Продукт: maxima premium/);

    const oldWelcome = buildWelcomeMessage('страницы диагностики');
    assert.match(oldWelcome, /Это Maxima Consulting/);
    assert.match(oldWelcome, /страницы диагностики/);
    assert.equal(oldWelcome.includes('premium'), false);

    const welcome = buildWelcomeMessage('страницы maxima premium', 'premium');
    assert.match(welcome, /Это maxima premium/);
    assert.match(welcome, /закрытой встрече на 30 минут под NDA/);

    const oldDialog = buildDialogNotification(
      { source_campaign: 'site_organic', name: 'Иван' },
      leadId,
      'created',
    );
    assert.match(oldDialog, /^Новый Telegram-диалог/);
    assert.equal(oldDialog.includes('ПРЕМИУМ'), false);

    const dialog = buildDialogNotification(
      { source_campaign: 'premium', name: 'Иван' },
      leadId,
      'created',
    );
    assert.match(dialog, /^ПРЕМИУМ · Новый Telegram-диалог/);

    assert.equal(buildLeadTitle(plain, leadId), 'Заявка abcd1234 — Иван');
    assert.equal(buildLeadTitle(premium, leadId), 'Премиум abcd1234 — Иван');
    assert.equal(buildTaskTitle(plain, leadId), 'Первый контакт с лидом Иван [abcd1234]');
    assert.equal(
      buildTaskTitle(premium, leadId),
      'Первый контакт · Премиум · Иван [abcd1234]',
    );
    assert.equal(buildLeadEmailSubject(plain, leadId), `Заявка с сайта [${leadId}]`);
    assert.equal(buildLeadEmailSubject(premium, leadId), `Заявка Премиум [${leadId}]`);
    assert.equal(buildCommentsForStore(plain, leadId).includes('product:'), false);
    assert.match(buildCommentsForStore(premium, leadId), /product: premium/);
  });

  it('дозаполнение дописывается к текущим комментариям, а не заменяет их', () => {
    const current = 'lead_id: ' + leadId + '\\n\\nКомментарий менеджера вручную';

    const comment = buildEnrichComment(current, { legal_form: 'ooo_usn' }, leadId);

    assert.ok(comment.startsWith(current), 'прежние комментарии должны сохраниться');
    assert.match(comment, /Комментарий менеджера вручную/);
    assert.match(comment, /Дозаполнение/);
    assert.match(comment, /Юрлицо\/режим: ООО\/УСН/);

    // Без прежних комментариев остаётся только блок дозаполнения.
    const fresh = buildEnrichComment('', { budget: 'discuss' }, leadId);
    assert.match(fresh, /Дозаполнение/);
    assert.match(fresh, /Бюджет: обсудим на встрече/);

    // Пустое дозаполнение ничего не меняет.
    assert.equal(buildEnrichComment(current, {}, leadId), null);
  });

  it('разбирает start premium-abcd1234', () => {
    assert.deepEqual(parseStartPayload('premium-abcd1234'), {
      source_campaign: 'premium',
      click_id: 'abcd1234',
    });
    const config = getSourceConfig('premium');
    assert.equal(config.utm_source, 'premium');
    assert.equal(config.utm_medium, 'landing');
    assert.equal(config.page_label, 'страницы maxima premium');
    assert.equal(config.source_campaign, 'premium');
  });
});
