const { appendLogLine, dataFile, ensureDataDir } = require('./fileStore');

function leadsLog() {
  return dataFile('leads.log');
}

function conversionExportLog() {
  return dataFile('conversion-export.log');
}

function logLeadAttempt(entry) {
  ensureDataDir();
  const line = JSON.stringify({
    ...entry,
    logged_at: new Date().toISOString(),
  });
  appendLogLine(leadsLog(), `${line}\n`);
}

function logConversionExport(entry) {
  ensureDataDir();
  const line = JSON.stringify({
    ...entry,
    logged_at: new Date().toISOString(),
  });
  appendLogLine(conversionExportLog(), `${line}\n`);
}

module.exports = {
  logLeadAttempt,
  logConversionExport,
};
