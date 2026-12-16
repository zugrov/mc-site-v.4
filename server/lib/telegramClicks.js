const {
  dataFile,
  ensureDataDir,
  readJsonFile,
  writeStoreFile,
} = require('./fileStore');

const TTL_MS = 24 * 60 * 60 * 1000;

function clicksFile() {
  return dataFile('telegram-clicks.json');
}

function readClicks() {
  ensureDataDir();
  return readJsonFile(clicksFile(), {});
}

function writeClicks(clicks) {
  ensureDataDir();
  writeStoreFile(clicksFile(), clicks);
}

function saveClick(clickId, meta) {
  const clicks = readClicks();
  clicks[clickId] = {
    ...meta,
    created_at: new Date().toISOString(),
  };
  writeClicks(clicks);
}

function consumeClick(clickId) {
  const clicks = readClicks();
  const entry = clicks[clickId];

  if (!entry) {
    return null;
  }

  delete clicks[clickId];
  writeClicks(clicks);

  const ageMs = Date.now() - new Date(entry.created_at).getTime();
  if (ageMs > TTL_MS) {
    return null;
  }

  return {
    source_campaign: entry.source_campaign,
    client_id: entry.client_id || '',
    yclid: entry.yclid || '',
    landing_url: entry.landing_url || '',
  };
}

module.exports = {
  saveClick,
  consumeClick,
};
