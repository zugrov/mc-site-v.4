const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { describe, it, beforeEach, afterEach } = require('node:test');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lead-store-'));
process.env.LEAD_DATA_DIR = DATA_DIR;
process.env.LEAD_MAX_FILE_BYTES = '4096';

const {
  readJsonFile,
  writeJsonFile,
  writeStoreFile,
  appendLogLine,
  rotateFile,
} = require('../lib/fileStore');
const { saveLeadMeta, getLeadMeta } = require('../lib/leadStore');
const { upsert, findRecent } = require('../lib/contactsIndex');

function indexFile() {
  return path.join(DATA_DIR, 'leads-index.json');
}

describe('Файловые хранилища', () => {
  beforeEach(() => {
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
    fs.mkdirSync(DATA_DIR, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
  });

  it('запись индекса атомарна: временный файл не остаётся', () => {
    saveLeadMeta('lead-1', { bitrix_id: 1, payload: { name: 'Иван' } });

    const files = fs.readdirSync(DATA_DIR);
    assert.equal(files.includes('leads-index.json'), true);
    assert.equal(files.some((file) => file.endsWith('.tmp')), false);

    const parsed = JSON.parse(fs.readFileSync(indexFile(), 'utf8'));
    assert.equal(parsed['lead-1'].bitrix_id, 1);
  });

  it('битый JSON восстанавливается из .bak, а не обнуляется', () => {
    saveLeadMeta('lead-1', { bitrix_id: 1, payload: { name: 'Иван' } });
    saveLeadMeta('lead-2', { bitrix_id: 2, payload: { name: 'Пётр' } });

    // Порча основного файла: следующая запись не должна затереть индекс.
    fs.writeFileSync(indexFile(), '{ битый json', 'utf8');

    const meta = getLeadMeta('lead-1');
    assert.ok(meta, 'данные должны восстановиться из резервной копии');
    assert.equal(meta.bitrix_id, 1);
  });

  it('после восстановления из .bak новая запись сохраняет прежние данные', () => {
    saveLeadMeta('lead-1', { bitrix_id: 1, payload: { name: 'Иван' } });
    saveLeadMeta('lead-2', { bitrix_id: 2, payload: { name: 'Пётр' } });

    fs.writeFileSync(indexFile(), 'не json вовсе', 'utf8');

    saveLeadMeta('lead-3', { bitrix_id: 3, payload: { name: 'Анна' } });

    assert.ok(getLeadMeta('lead-3'));
    assert.ok(getLeadMeta('lead-1') || getLeadMeta('lead-2'), 'старые записи не должны исчезнуть');
  });

  it('индекс контактов не обнуляется при битом JSON', () => {
    upsert('@contact-one', { lead_id: 'lead-a', bitrix_id: 10 });
    upsert('@contact-two', { lead_id: 'lead-b', bitrix_id: 11 });

    const contactsFile = path.join(DATA_DIR, 'contacts-index.json');
    fs.writeFileSync(contactsFile, '{broken', 'utf8');

    const found = findRecent('@contact-one');
    assert.ok(found, 'контакт должен найтись после восстановления из .bak');
    assert.equal(found.lead_id, 'lead-a');
  });

  it('лог ротируется в .1 при превышении размера', () => {
    const logFile = path.join(DATA_DIR, 'test.log');
    const line = 'x'.repeat(512) + '\n';

    for (let i = 0; i < 12; i += 1) {
      appendLogLine(logFile, line);
    }

    assert.equal(fs.existsSync(logFile + '.1'), true, 'должен появиться ротированный файл');
    assert.equal(fs.statSync(logFile).size < 4096, true, 'активный лог должен быть меньше лимита');
  });

  it('ротация заменяет предыдущий .1', () => {
    const logFile = path.join(DATA_DIR, 'rotate.log');
    fs.writeFileSync(logFile, 'первая версия', 'utf8');
    rotateFile(logFile);

    assert.equal(fs.readFileSync(logFile + '.1', 'utf8'), 'первая версия');

    fs.writeFileSync(logFile, 'вторая версия', 'utf8');
    rotateFile(logFile);

    assert.equal(fs.readFileSync(logFile + '.1', 'utf8'), 'вторая версия');
  });

  it('writeStoreFile укладывает индекс в лимит размера', () => {
    const file = path.join(DATA_DIR, 'big-index.json');
    const records = {};

    for (let i = 0; i < 200; i += 1) {
      records[`key-${i}`] = {
        payload: 'x'.repeat(200),
        updated_at: new Date(Date.now() - i * 1000).toISOString(),
      };
    }

    writeStoreFile(file, records);

    const size = fs.statSync(file).size;
    assert.equal(size <= 4096, true, 'размер индекса должен быть в пределах лимита: ' + size);

    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.ok(Object.keys(parsed).length > 0, 'индекс не должен быть пустым');
    assert.ok(parsed['key-0'], 'самые свежие записи должны сохраниться');
  });

  it('чтение отсутствующего файла возвращает запасное значение', () => {
    const value = readJsonFile(path.join(DATA_DIR, 'нет-такого.json'), { fallback: true });
    assert.deepEqual(value, { fallback: true });
  });
});
