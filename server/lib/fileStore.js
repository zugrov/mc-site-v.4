const fs = require('fs');
const path = require('path');

// Предел размера для логов и индексов с персональными данными (~5 МБ).
// Переопределяется переменной окружения — используется в тестах.
const MAX_FILE_BYTES = Number(process.env.LEAD_MAX_FILE_BYTES) || 5 * 1024 * 1024;

function dataDir() {
  return process.env.LEAD_DATA_DIR || path.join(__dirname, '..', 'data');
}

function dataFile(name) {
  return path.join(dataDir(), name);
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function ensureDataDir() {
  ensureDir(dataDir());
}

function fileSize(filePath) {
  try {
    return fs.statSync(filePath).size;
  } catch (error) {
    return 0;
  }
}

// Ротация: текущий файл переименовывается в .1, предыдущий .1 удаляется.
function rotateFile(filePath) {
  const rotated = `${filePath}.1`;

  try {
    if (fs.existsSync(rotated)) {
      fs.rmSync(rotated, { force: true });
    }
    fs.renameSync(filePath, rotated);
  } catch (error) {
    console.error('`[fileStore]` не удалось ротировать `' + filePath + '`:', error.message);
  }
}

function recordTimestamp(record) {
  const raw = record
    && (record.updated_at || record.created_at || record.exported_at || record.saved_at || record.logged_at);
  const time = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(time) ? time : 0;
}

// Ограничивает размер индекса: оставляем самые свежие записи.
function fitToLimit(records, maxBytes) {
  if (!records || typeof records !== 'object') {
    return records;
  }

  const limit = maxBytes || MAX_FILE_BYTES;

  if (Buffer.byteLength(JSON.stringify(records, null, 2), 'utf8') <= limit) {
    return records;
  }

  const entries = Object.entries(records)
    .map(function (entry) {
      return {
        key: entry[0],
        value: entry[1],
        time: recordTimestamp(entry[1]),
      };
    })
    .sort(function (a, b) {
      return b.time - a.time;
    });

  const result = {};
  let size = 2;

  for (const entry of entries) {
    // Размер одной записи в том же формате, что и итоговый JSON-файл.
    const chunk = Buffer.byteLength(
      JSON.stringify({ [entry.key]: entry.value }, null, 2),
      'utf8',
    ) - 1;

    if (size + chunk > limit) {
      continue;
    }

    result[entry.key] = entry.value;
    size += chunk;
  }

  // Точная проверка: при нехватке места убираем самые старые записи.
  while (
    Object.keys(result).length
    && Buffer.byteLength(JSON.stringify(result, null, 2), 'utf8') > limit
  ) {
    const oldest = Object.keys(result).pop();
    delete result[oldest];
  }

  return result;
}

// Чтение JSON-файла: при битом файле пишем в лог и пробуем резервную копию .bak.
// Молчаливый возврат {} затирал индекс следующей записью.
function readJsonFile(filePath, fallback) {
  if (!fs.existsSync(filePath)) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (error) {
    console.error('`[fileStore]` не удалось прочитать `' + filePath + '`:', error.message);
  }

  const backupPath = `${filePath}.bak`;

  if (fs.existsSync(backupPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
      console.error('`[fileStore]` данные восстановлены из `' + backupPath + '`');
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (error) {
      console.error('`[fileStore]` резервная копия `' + backupPath + '` не читается:', error.message);
    }
  }

  // Битый файл сохраняем рядом: данные не пропадают молча.
  try {
    fs.copyFileSync(filePath, `${filePath}.broken`);
    console.error('`[fileStore]` битый файл сохранён как `' + filePath + '.broken`');
  } catch (error) {
    console.error('`[fileStore]` не удалось сохранить битый файл `' + filePath + '`:', error.message);
  }

  return fallback;
}

// Атомарная запись JSON: сначала временный файл, затем переименование.
function writeJsonFile(filePath, data) {
  ensureDir(path.dirname(filePath));

  const serialized = JSON.stringify(data, null, 2);
  const tmpPath = `${filePath}.tmp`;

  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, filePath);

  try {
    const backupPath = `${filePath}.bak`;
    const backupTmpPath = `${backupPath}.tmp`;
    fs.writeFileSync(backupTmpPath, serialized, 'utf8');
    fs.renameSync(backupTmpPath, backupPath);
  } catch (error) {
    console.error('`[fileStore]` не удалось сохранить резервную копию `' + filePath + '`:', error.message);
  }
}

// Запись индекса: при превышении лимита старый файл уходит в .1.
// options.fit: false — для структур, где лимит применяется к вложенной карте.
function writeStoreFile(filePath, data, options) {
  ensureDir(path.dirname(filePath));

  if (fileSize(filePath) >= MAX_FILE_BYTES) {
    rotateFile(filePath);
  }

  const payload = options && options.fit === false ? data : fitToLimit(data);
  writeJsonFile(filePath, payload);
}

// Дописывание в лог с ограничением размера: при превышении лимита файл ротируется в .1.
function appendLogLine(filePath, line) {
  ensureDir(path.dirname(filePath));

  if (fileSize(filePath) >= MAX_FILE_BYTES) {
    rotateFile(filePath);
  }

  fs.appendFileSync(filePath, line, 'utf8');
}

module.exports = {
  MAX_FILE_BYTES,
  dataDir,
  dataFile,
  ensureDir,
  ensureDataDir,
  fitToLimit,
  readJsonFile,
  writeJsonFile,
  writeStoreFile,
  appendLogLine,
  rotateFile,
};
