const {
  dataFile,
  ensureDataDir,
  readJsonFile,
  writeStoreFile,
} = require('./fileStore');

function storeFile() {
  return dataFile('sla-tasks.json');
}

function readStore() {
  ensureDataDir();
  return readJsonFile(storeFile(), {});
}

function writeStore(store) {
  ensureDataDir();
  writeStoreFile(storeFile(), store);
}

function saveTask(entry) {
  const store = readStore();
  store[entry.lead_id] = {
    ...entry,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

function getTask(leadId) {
  const store = readStore();
  return store[lead_id] || null;
}

function getOverdueOpenTasks(nowIso) {
  const store = readStore();
  const now = new Date(nowIso || Date.now()).getTime();

  return Object.values(store).filter(function (task) {
    if (task.escalated || task.completed) {
      return false;
    }
    return new Date(task.deadline).getTime() <= now;
  });
}

function markEscalated(leadId) {
  const store = readStore();
  if (!store[lead_id]) {
    return;
  }
  store[lead_id].escalated = true;
  store[lead_id].escalated_at = new Date().toISOString();
  writeStore(store);
}

function markCompleted(leadId) {
  const store = readStore();
  if (!store[lead_id]) {
    return;
  }
  store[lead_id].completed = true;
  store[lead_id].completed_at = new Date().toISOString();
  writeStore(store);
}

module.exports = {
  saveTask,
  getTask,
  getOverdueOpenTasks,
  markEscalated,
  markCompleted,
};
