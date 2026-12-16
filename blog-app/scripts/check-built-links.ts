/**
 * Проверка собранного блога и страниц гайдов:
 *  - локальные ссылки (href/src/srcset) указывают на существующие файлы;
 *  - на каждой странице есть canonical, description и JSON-LD.
 *
 * Запуск: npx tsx scripts/check-built-links.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");

const TARGETS = [
  { dir: path.join(repoRoot, "blog"), label: "blog" },
  { dir: path.join(repoRoot, "guides"), label: "guides" },
];

const LINK_ATTR_RE = /\b(?:href|src)\s*=\s*"([^"]*)"/gi;
const SRCSET_ATTR_RE = /\bsrcset\s*=\s*"([^"]*)"/gi;

function htmlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(full));
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

/** Куда на диске соответствует URL сайта. */
function resolveLocal(url: string, pagePath: string): string | null {
  const clean = url.split("#")[0].split("?")[0];
  if (!clean) return null;
  if (/^(https?:|mailto:|tel:|data:|javascript:)/i.test(clean)) return null;
  if (clean.startsWith("//")) return null;

  if (clean.startsWith("/")) {
    if (clean.endsWith("/")) return path.join(repoRoot, clean, "index.html");
    return path.join(repoRoot, clean);
  }
  return path.resolve(path.dirname(pagePath), clean);
}

function exists(target: string): boolean {
  if (fs.existsSync(target)) return true;
  // nginx отдаёт чистые URL через одноимённый .html (/gajdy -> /gajdy.html).
  if (fs.existsSync(`${target}.html`)) return true;
  return fs.existsSync(path.join(target, "index.html"));
}

function checkPage(file: string): string[] {
  const html = fs.readFileSync(file, "utf-8");
  const problems: string[] = [];
  const rel = path.relative(repoRoot, file);
  const urls: string[] = [];

  for (const match of html.matchAll(LINK_ATTR_RE)) {
    urls.push(match[1].trim());
  }
  for (const match of html.matchAll(SRCSET_ATTR_RE)) {
    for (const part of match[1].split(",")) {
      urls.push(part.trim().split(/\s+/)[0]);
    }
  }

  for (const url of urls) {
    if (!url) continue;
    const target = resolveLocal(url, file);
    if (!target) continue;
    if (!exists(target)) problems.push(`битая ссылка: ${url}`);
  }

  if (!/<link\s+rel="canonical"/i.test(html)) problems.push("нет canonical");
  if (!/<meta\s+name="description"/i.test(html)) {
    problems.push("нет meta description");
  }
  const ld = html.match(
    /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i,
  );
  if (!ld) {
    problems.push("нет JSON-LD");
  } else {
    try {
      JSON.parse(ld[1]);
    } catch (err) {
      problems.push(`JSON-LD не парсится: ${(err as Error).message}`);
    }
  }
  return problems.map((p) => `${rel}: ${p}`);
}

function main() {
  const problems: string[] = [];
  let checked = 0;
  for (const target of TARGETS) {
    if (!fs.existsSync(target.dir)) continue;
    for (const file of htmlFiles(target.dir)) {
      checked += 1;
      problems.push(...checkPage(file));
    }
  }
  console.log(`Проверено HTML-файлов: ${checked}`);
  if (problems.length === 0) {
    console.log("Битых локальных ссылок и пропущенных мета-тегов нет.");
    return;
  }
  console.log(`Проблем: ${problems.length}`);
  for (const problem of problems) console.log(" -", problem);
  process.exitCode = 1;
}

main();
