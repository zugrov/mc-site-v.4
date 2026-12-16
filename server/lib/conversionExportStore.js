const {
  dataFile,
  ensureDataDir,
  fitToLimit,
  readJsonFile,
  writeStoreFile,
} = require('./fileStore');

function stateFile() {
  return dataFile('conversion-export-state.json');
}

function emptyState() {
  return {
    last_run_at: null,
    exported: {},
  };
}

function readState() {
  ensureDataDir();
  const parsed = readJsonFile(stateFile(), emptyState());

  return {
    last_run_at: parsed.last_run_at || null,
    exported: parsed.exported && typeof parsed.exported === 'object' ? parsed.exported : {},
  };
}

function writeState(state) {
  ensureDataDir();
  writeStoreFile(stateFile(), {
    last_run_at: state.last_run_at || null,
    exported: fitToLimit(state.exported || {}),
  }, { fit: false });
}

function isExported(leadId, goal) {
  const state = readState();
  return Boolean(state.exported[`${leadId}:${goal}`]);
}

function markExported(entries) {
  const state = readState();
  entries.forEach(function (entry) {
    state.exported[`${entry.leadId}:${entry.goal}`] = {
      exported_at: new Date().toISOString(),
      lead_id: entry.leadId,
      deal_id: entry.dealId || null,
      goal: entry.goal,
    };
  });
  writeState(state);
}

function setLastRunAt(isoDate) {
  const state = readState();
  state.last_run_at = isoDate;
  writeState(state);
}

function getLastRunAt(defaultIso) {
  const state = readState();
  return state.last_run_at || defaultIso;
}

module.exports = {
  getLastRunAt,
  isExported,
  markExported,
  setLastRunAt,
};
