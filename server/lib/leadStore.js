const {
  dataFile,
  ensureDataDir,
  readJsonFile,
  writeStoreFile,
} = require('./fileStore');

function indexFile() {
  return dataFile('leads-index.json');
}

function readIndex() {
  ensureDataDir();
  return readJsonFile(indexFile(), {});
}

function writeIndex(index) {
  ensureDataDir();
  writeStoreFile(indexFile(), index);
}

function saveLeadMeta(leadId, meta) {
  const index = readIndex();
  index[leadId] = {
    ...meta,
    updated_at: new Date().toISOString(),
  };
  writeIndex(index);
}

function getLeadMeta(leadId) {
  const index = readIndex();
  return index[leadId] || null;
}

module.exports = {
  saveLeadMeta,
  getLeadMeta,
};
