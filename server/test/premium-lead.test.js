const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { leadStep1Schema } = require('../lib/validation');
const {
  buildLeadMessage,
  buildWelcomeMessage,
  buildDialogNotification,
} = require('../lib/telegram');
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

    const plainMessage = buildLeadMessage(plain, leadId, false);
    assert.match(plainMessage, /^Новая заявка \[lead_id: abcd1234/);
    assert.equal(plainMessage.includes('ПРЕМИУМ'), false);
    assert.equal(plainMessage.includes('maxima premium'), false);
    assert.equal(/Статус CRM/.test(plainMessage), false);

    const premiumMessage = buildLeadMessage(premium, leadId, false);
    assert.match(premiumMessage, /^ПРЕМИУМ · Новая заявка/);
    assert.match(premiumMessage, /Продукт: maxima premium/);
    assert.equal(/Статус CRM/.test(premiumMessage), false);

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
      false,
    );
    assert.match(oldDialog, /^Новый Telegram-диалог/);
    assert.equal(oldDialog.includes('ПРЕМИУМ'), false);
    assert.equal(/Статус CRM/.test(oldDialog), false);

    const dialog = buildDialogNotification(
      { source_campaign: 'premium', name: 'Иван' },
      leadId,
      false,
    );
    assert.match(dialog, /^ПРЕМИУМ · Новый Telegram-диалог/);

    assert.equal(buildLeadEmailSubject(plain, leadId), `Заявка с сайта [${leadId}]`);
    assert.equal(buildLeadEmailSubject(premium, leadId), `Заявка Премиум [${leadId}]`);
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
