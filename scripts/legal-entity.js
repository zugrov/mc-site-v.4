#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = 'data/legal-entity.json';
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist']);

const MARKER_RE =
  /<([a-zA-Z0-9]+)\b([^>]*\bdata-legal="([a-z0-9_]+)"[^>]*)>([\s\S]*?)<\/\1>/g;
const JSON_RE =
  /<script\b([^>]*\bdata-legal-json="([a-z0-9_]+)"[^>]*)>([\s\S]*?)<\/script>/gi;

const BARE_PHRASES = [
  '690808516657',
  'плательщик НПД',
  'ПНнПД Зугров Максим Евгеньевич',
];

function loadEntity(root) {
  const file = path.join(root, CONFIG_PATH);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function render(entity) {
  const requisites = [entity.operator_name];
  if (entity.operator_status_short) {
    requisites.push(entity.operator_status_short);
  }
  if (entity.inn) {
    requisites.push(`ИНН ${entity.inn}`);
  }
  if (entity.kpp) {
    requisites.push(`КПП ${entity.kpp}`);
  }
  if (entity.ogrn) {
    requisites.push(`ОГРН ${entity.ogrn}`);
  }

  const rendered = {
    requisites_line: requisites.join(', '),
    operator_name: entity.operator_name,
    operator_short: `${entity.operator_status_abbr} ${entity.operator_name}`.trim(),
    tax_status: entity.operator_status_full,
    operator_status_line: entity.operator_status_line,
    phone_display: entity.phone_display,
  };
  if (entity.inn) {
    rendered.inn = entity.inn;
  }
  if (entity.ogrn) {
    rendered.ogrn = entity.ogrn;
  }
  if (entity.kpp) {
    rendered.kpp = entity.kpp;
  }
  if (entity.legal_address) {
    rendered.legal_address = entity.legal_address;
  }
  return rendered;
}

function walkHtml(root, onFile) {
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        onFile(full);
      }
    }
  }
  walk(root);
}

function textOf(inner) {
  return inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function applyMarkers(html, rendered, entity) {
  return html.replace(MARKER_RE, (full, tag, attrs, key) => {
    if (!Object.prototype.hasOwnProperty.call(rendered, key)) {
      return full;
    }
    let nextAttrs = attrs;
    if (key === 'phone_display' && /href="tel:[^"]*"/.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(
        /href="tel:[^"]*"/,
        `href="tel:${entity.phone_e164}"`,
      );
    }
    return `<${tag}${nextAttrs}>${rendered[key]}</${tag}>`;
  });
}

function applyJsonLd(html, entity) {
  return html.replace(JSON_RE, (full, attrs, kind, body) => {
    if (kind !== 'professional_service') {
      return full;
    }
    const data = JSON.parse(body);
    data.legalName = entity.operator_name;
    data.telephone = entity.phone_e164;
    if (entity.inn) {
      data.taxID = entity.inn;
    } else {
      delete data.taxID;
    }
    const json = JSON.stringify(data, null, 2)
      .split('\n')
      .map((line, index) => (index === 0 ? line : `  ${line}`))
      .join('\n');
    return `<script${attrs}>\n  ${json}\n  </script>`;
  });
}

function syncLegalEntity(root) {
  const entity = loadEntity(root);
  const rendered = render(entity);
  const changed = [];
  walkHtml(root, (file) => {
    const original = fs.readFileSync(file, 'utf8');
    let next = applyMarkers(original, rendered, entity);
    next = applyJsonLd(next, entity);
    if (next !== original) {
      fs.writeFileSync(file, next);
      changed.push(path.relative(root, file));
    }
  });
  return changed;
}

function checkLegalEntity(root) {
  const entity = loadEntity(root);
  const rendered = render(entity);
  const problems = [];
  const seen = new Set();

  if (entity.ogrn !== null || entity.kpp !== null || entity.legal_address !== null) {
    for (const key of ['ogrn', 'kpp', 'legal_address']) {
      if (entity[key] && !rendered[key]) {
        problems.push(`${key} задан, но не попал в набор полей для HTML`);
      }
    }
  }

  walkHtml(root, (file) => {
    const relative = path.relative(root, file);
    let html = fs.readFileSync(file, 'utf8');

    html.replace(JSON_RE, (full, attrs, kind, body) => {
      if (kind !== 'professional_service') {
        return full;
      }
      let data;
      try {
        data = JSON.parse(body);
      } catch (error) {
        problems.push(`${relative}: JSON-LD не разбирается`);
        return full;
      }
      if (data.legalName !== entity.operator_name) {
        problems.push(`${relative}: legalName не совпадает с operator_name`);
      }
      if (entity.inn && data.taxID !== entity.inn) {
        problems.push(`${relative}: taxID не совпадает с inn`);
      }
      if (data.telephone !== entity.phone_e164) {
        problems.push(`${relative}: telephone не совпадает с phone_e164`);
      }
      return full;
    });

    html.replace(MARKER_RE, (full, tag, attrs, key, inner) => {
      seen.add(key);
      if (!Object.prototype.hasOwnProperty.call(rendered, key)) {
        problems.push(`${relative}: неизвестное поле data-legal="${key}"`);
        return full;
      }
      if (textOf(inner) !== rendered[key]) {
        problems.push(
          `${relative}: data-legal="${key}" = «${textOf(inner)}», `
          + `ожидалось «${rendered[key]}»`,
        );
      }
      if (key === 'phone_display' && attrs.includes('href=')) {
        const expectedHref = `href="tel:${entity.phone_e164}"`;
        if (!attrs.includes(expectedHref)) {
          problems.push(`${relative}: href телефона не совпадает с phone_e164`);
        }
      }
      return full;
    });

    let stripped = html.replace(JSON_RE, '');
    stripped = stripped.replace(MARKER_RE, '');
    for (const phrase of BARE_PHRASES) {
      if (stripped.includes(phrase)) {
        problems.push(`${relative}: «${phrase}» вне data-legal`);
      }
    }
  });

  for (const key of ['ogrn', 'kpp', 'legal_address']) {
    if (entity[key] && !seen.has(key)) {
      problems.push(
        `${key} заполнен в конфиге, но в HTML нет data-legal="${key}"`,
      );
    }
  }

  if (!seen.has('requisites_line') || !seen.has('operator_name') || !seen.has('inn')) {
    problems.push('в HTML нет обязательных маркеров реквизитов');
  }

  return problems;
}

module.exports = {
  loadEntity,
  render,
  checkLegalEntity,
  syncLegalEntity,
};

if (require.main === module) {
  const root = path.join(__dirname, '..');
  if (process.argv.includes('--sync')) {
    const changed = syncLegalEntity(root);
    console.log(changed.length ? changed.join('\n') : 'HTML уже совпадает с конфигом');
  }
  const problems = checkLegalEntity(root);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('реквизиты совпадают с data/legal-entity.json');
}
