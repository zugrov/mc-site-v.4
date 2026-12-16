const { appendLogLine, dataFile, ensureDataDir } = require('./fileStore');

function failedLog() {
  return dataFile('failed-leads.log');
}

function saveFailedLead(payload) {
  ensureDataDir();
  const line = JSON.stringify({
    ...payload,
    saved_at: new Date().toISOString(),
  });
  appendLogLine(failedLog(), `${line}\n`);
}

module.exports = {
  saveFailedLead,
};
