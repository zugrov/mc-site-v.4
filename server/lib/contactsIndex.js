const {
  dataFile,
  ensureDataDir,
  readJsonFile,
  writeStoreFile,
} = require('./fileStore');

const DEFAULT_DAYS = 30;

function indexFile() {
  return dataFile('contacts-index.json');
}

function readIndex() {
  ensureDataDir();
  return readJsonFile(indexFile(), {});
}

function writeIndex(index) {
  ensureDataDir();
  writeStoreFile(indexFile(), index);
}

function normalizeContact(contact) {
  const trimmed = contact.trim();

  if (trimmed.startsWith('@')) {
    return `tg:${trimmed.toLowerCase()}`;
  }

  if (/t\.me/i.test(trimmed)) {
    const match = trimmed.match(/t\.me\/([a-zA-Z0-9_]+)/i);
    if (match) {
      return `tg:@${match[1].toLowerCase()}`;
    }
  }

  let digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('8')) {
    digits = `7${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    digits = `7${digits}`;
  }

  return digits ? `phone:${digits}` : `raw:${trimmed.toLowerCase()}`;
}

function findEntry(index, key, days) {
  const periodDays = days || DEFAULT_DAYS;
  const entry = index[key];

  if (!entry) {
    return null;
  }

  const ageMs = Date.now() - new Date(entry.updated_at).getTime();
  if (ageMs > periodDays * 24 * 60 * 60 * 1000) {
    return null;
  }

  return {
    lead_id: entry.lead_id,
    bitrix_id: entry.bitrix_id,
    updated_at: entry.updated_at,
  };
}

function findRecent(contact, days) {
  return findEntry(readIndex(), normalizeContact(contact), days);
}

function upsert(contact, meta) {
  const key = normalizeContact(contact);
  upsertByKey(key, meta);
}

function findRecentByKey(key, days) {
  return findEntry(readIndex(), key, days);
}

function upsertByKey(key, meta) {
  const index = readIndex();
  index[key] = {
    ...meta,
    updated_at: new Date().toISOString(),
  };
  writeIndex(index);
}

function buildTelegramContactKey(username, userId) {
  if (username) {
    return `tg:@${username.toLowerCase()}`;
  }
  return `tg:id:${userId}`;
}

module.exports = {
  findRecent,
  upsert,
  normalizeContact,
  findRecentByKey,
  upsertByKey,
  buildTelegramContactKey,
};
