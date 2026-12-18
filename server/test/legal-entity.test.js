const assert = require('node:assert/strict');
const path = require('node:path');
const { describe, it } = require('node:test');

const { loadEntity, render, checkLegalEntity } = require('../../scripts/legal-entity');

const ROOT = path.join(__dirname, '..', '..');

describe('конфиг реквизитов НПД', () => {
  it('HTML совпадает с data/legal-entity.json, реквизиты ООО не подставлены', () => {
    const entity = loadEntity(ROOT);
    assert.equal(entity.regime, 'npd');
    assert.equal(entity.operator_name, 'Зугров Максим Евгеньевич');
    assert.equal(entity.inn, '690808516657');
    assert.equal(entity.ogrn, null);
    assert.equal(entity.kpp, null);
    assert.equal(entity.legal_address, null);

    const rendered = render(entity);
    assert.equal(
      rendered.requisites_line,
      'Зугров Максим Евгеньевич, плательщик НПД, ИНН 690808516657',
    );
    assert.equal(rendered.ogrn, undefined);
    assert.equal(rendered.kpp, undefined);
    assert.equal(rendered.legal_address, undefined);

    const problems = checkLegalEntity(ROOT);
    assert.deepEqual(problems, []);
  });
});
