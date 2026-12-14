// Поведенческий QA для /premium/: проверяет то, что видит человек, а не настройки кода.
// Запуск: cd Visual/premium/qa && npm i && npx playwright install chromium && node human-qa.mjs
// Против боевого сайта: BASE_URL=https://maxima-consulting.ru node human-qa.mjs
// Утверждения в этом файле менять запрещено. Если тест мешает — сообщите владельцу, не правьте пороги.

import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const out = path.join(here, 'human');
const port = Number(process.env.PORT || 8911);
const base = process.env.BASE_URL || 'http://127.0.0.1:' + port;
const exe = process.env.CHROME_PATH || undefined;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  if (process.env.BASE_URL) return null;
  return spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
}

async function open(browser, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: opts.w || 1440, height: opts.h || 900 },
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference',
    recordVideo: opts.video ? { dir: out, size: { width: 1280, height: 800 } } : undefined,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => sessionStorage.setItem('premium-loader-seen', '1'));
  await page.goto(base + '/premium/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.PremiumIpad && window.gsap && !document.getElementById('loader'));
  await sleep(1500);
  return { ctx, page, errors };
}

// Снимок состояния демо. Сцена берётся из #ipad[data-scene]; если атрибута нет — по содержимому экрана.
const probe = (page) => page.evaluate(() => {
  const dev = document.getElementById('ipad');
  const r = dev.getBoundingClientRect();
  const vis = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
  const chat = document.querySelector('#product .chat') || document.getElementById('botChat');
  const cr = chat.getBoundingClientRect();
  const shown = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.5) return false;
      if (n.hidden) return false;
    }
    const e = el.getBoundingClientRect();
    return e.height > 0 && e.bottom > cr.top + 2 && e.top < cr.bottom - 2;
  };
  const rows = [...document.querySelectorAll('#botChat .b-title, #botChat .b-row, #botChat .b-risk')].filter(shown).length;
  const lock = document.getElementById('ipadLock');
  let lockCover = 0;
  if (lock && !lock.hidden && parseFloat(getComputedStyle(lock).opacity) > 0.05) {
    const l = lock.getBoundingClientRect();
    const ov = Math.max(0, Math.min(l.bottom, cr.bottom) - Math.max(l.top, cr.top)) * Math.max(0, Math.min(l.right, cr.right) - Math.max(l.left, cr.left));
    lockCover = ov / Math.max(1, cr.width * cr.height);
  }
  let scene = dev.dataset.scene !== undefined ? Number(dev.dataset.scene) : null;
  if (scene === null) {
    const t = (document.getElementById('botChat').innerText || '');
    const banner = document.getElementById('ipadBanner');
    if (/Платёж #/.test(t)) scene = 6; else if (/Почему/.test(t)) scene = 5; else if (/Алерты/.test(t)) scene = 4;
    else if (/Разрез/.test(t)) scene = 3; else if (/дайджест/i.test(t)) scene = 2;
    else if (banner && !banner.hidden) scene = 1; else scene = 0;
  }
  const card = document.querySelector('#vTrack .v-card');
  const odo = document.querySelector('#botChat [data-odo="612400"]');
  return {
    y: Math.round(scrollY), vis: +vis.toFixed(2), devTop: Math.round(r.top), devH: Math.round(r.height),
    fixed: getComputedStyle(document.getElementById('demoStage') || dev).position === 'fixed',
    rows, lockCover: +lockCover.toFixed(2), scene,
    vx: card ? Math.round(card.getBoundingClientRect().left) : null,
    vIndex: (document.getElementById('vIndex') || {}).textContent || '',
    odo: odo ? odo.innerText.replace(/\s/g, '') : null,
  };
});

const results = [];
function report(id, title, ok, detail) {
  results.push({ id, title, ok, detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + title + (detail ? '\n       ' + detail : ''));
}

async function pinStart(page) {
  return page.evaluate(() => {
    const pin = window.ScrollTrigger && window.ScrollTrigger.getById('productPin');
    if (pin) return Math.round(pin.start);
    const s = document.getElementById('demoStage') || document.getElementById('ipad');
    return Math.round(s.getBoundingClientRect().top + scrollY - 100);
  });
}

async function jump(page, y) {
  await page.evaluate((y) => { if (window.lenis) window.lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); }, y);
  await sleep(700);
}

// H-01. Лента отраслей: колесо мыши в любой точке экрана двигает страницу или ленту, ни одного «мёртвого» участка.
async function h01(browser) {
  const spots = [['заголовок', 0.3, 'h2'], ['карточки', 0.5, 'card'], ['левый край', 0.03, 'card']];
  for (const [name, fx, target] of spots) {
    const { ctx, page } = await open(browser);
    const top = await page.evaluate(() => Math.round(document.getElementById('verticals').getBoundingClientRect().top + scrollY));
    await jump(page, top - 500);
    const pos = await page.evaluate((t) => {
      const el = t === 'h2' ? document.querySelector('#verticals h2') : document.querySelector('#vTrack .v-card');
      const r = el.getBoundingClientRect();
      return Math.round(Math.min(innerHeight - 60, Math.max(120, r.top + 40 > innerHeight ? innerHeight * 0.6 : r.top + 40)));
    }, target);
    await page.mouse.move(Math.round(1440 * fx), pos);
    let prev = await probe(page);
    let dead = 0, maxDead = 0, saw4 = false, passed = false;
    for (let i = 0; i < 90; i++) {
      await page.mouse.wheel(0, 100);
      await sleep(260);
      const s = await probe(page);
      const moved = Math.abs(s.y - prev.y) >= 10 || Math.abs((s.vx || 0) - (prev.vx || 0)) >= 10;
      dead = moved ? 0 : dead + 1;
      maxDead = Math.max(maxDead, dead);
      if (/04\s*\/\s*04/.test(s.vIndex)) saw4 = true;
      const secBottom = await page.evaluate(() => document.getElementById('verticals').getBoundingClientRect().bottom);
      if (secBottom < 0) { passed = true; break; }
      prev = s;
    }
    await page.screenshot({ path: path.join(out, 'h01-' + target + '-' + fx + '.png') });
    report('H-01/' + name, 'Отрасли: колесо над «' + name + '» — нет мёртвых щелчков, лента доходит до 04 / 04, страница идёт дальше',
      maxDead <= 2 && saw4 && passed, 'подряд без движения: ' + maxDead + ' (норма ≤ 2), 04/04: ' + saw4 + ', секция пройдена: ' + passed);
    await ctx.close();
  }
}

// H-02. Медленная прокрутка: дайджест появляется по строкам, экран блокировки не закрывает его.
async function h02(browser) {
  const { ctx, page } = await open(browser);
  await jump(page, (await pinStart(page)) - 400);
  await page.mouse.move(720, 450);
  const counts = new Set();
  let covered = 0, odoOk = null, digestSeen = false;
  for (let i = 0; i < 70; i++) {
    await page.mouse.wheel(0, 100);
    for (let k = 0; k < 4; k++) {
      await sleep(80);
      const s = await probe(page);
      if (s.scene === 2 || (s.scene <= 3 && s.rows > 0)) {
        digestSeen = true;
        if (s.rows > 0 && s.rows < 7) counts.add(s.rows);
        if (s.rows > 0 && s.lockCover > 0.15) covered += 1;
      }
    }
    const s = await probe(page);
    if (s.scene >= 3) {
      await sleep(1500);
      odoOk = (await probe(page)).odo;
      break;
    }
  }
  report('H-02a', 'Дайджест собирается по строкам (видно ≥ 4 промежуточных состояния)', counts.size >= 4, 'промежуточные состояния: ' + [...counts].join(',') + ', дайджест виден: ' + digestSeen);
  report('H-02b', 'Экран блокировки не перекрывает строки дайджеста', covered === 0, 'кадров с перекрытием: ' + covered);
  report('H-02c', 'Выручка в дайджесте остановилась на «612 400 ₽»', odoOk === '612400₽', 'видно: ' + odoOk);
  await ctx.close();
}

// H-03. Быстрый жест тачпадом не проматывает демо: максимум одна сцена вперёд, iPad на экране.
async function h03(browser) {
  const { ctx, page } = await open(browser);
  await jump(page, (await pinStart(page)) + 5);
  await page.mouse.move(720, 450);
  const before = await probe(page);
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 120); await sleep(16); }
  await sleep(2500);
  const after = await probe(page);
  report('H-03', 'Быстрый жест (30 × 120 px за 0,5 с) сдвигает демо не больше чем на одну сцену',
    after.scene - before.scene <= 1 && after.vis >= 0.9, 'сцена ' + before.scene + ' → ' + after.scene + ', видимость iPad ' + after.vis);
  await ctx.close();
}

// H-04/H-05. Автотур: сцены меняются только когда iPad на экране, на каждую сцену ≥ 1,8 с, финал за ≤ 30 с.
async function tour(browser, id, selector, prepareFn) {
  const { ctx, page } = await open(browser, { video: id === 'H-04' });
  if (prepareFn) await prepareFn(page);
  const btn = await page.$(selector);
  if (!btn) { report(id, 'Кнопка ' + selector + ' есть на странице', false, 'нет элемента'); await ctx.close(); return; }
  await btn.scrollIntoViewIfNeeded().catch(() => {});
  await btn.click();
  const t0 = Date.now();
  let last = (await probe(page)).scene, lastT = 0, minDwell = 99, offscreen = 0, maxScene = last;
  const changes = [];
  while (Date.now() - t0 < 30000) {
    await sleep(200);
    const s = await probe(page);
    const t = (Date.now() - t0) / 1000;
    if (s.scene !== last) {
      if (s.vis < 0.9) offscreen += 1;
      if (last >= 1) minDwell = Math.min(minDwell, t - lastT);
      changes.push(s.scene + '@' + t.toFixed(1) + 's');
      last = s.scene; lastT = t; maxScene = Math.max(maxScene, s.scene);
    }
    if (s.scene >= 6 && t - lastT > 2) break;
  }
  report(id, 'Автотур «' + selector + '»: сцены меняются при видимом iPad, ≥ 1,8 с на сцену, доходит до финала',
    offscreen === 0 && minDwell >= 1.8 && maxScene >= 6,
    'смены: ' + changes.join(' ') + ' | мин. пауза ' + (minDwell === 99 ? '—' : minDwell.toFixed(1) + ' с') + ', смен вне экрана ' + offscreen);
  await ctx.close();
}

// H-06. Клик внутри iPad не ломает страницу и не убивает сценарий.
async function h06(browser) {
  const { ctx, page } = await open(browser);
  const start = await pinStart(page);
  await jump(page, start - 300);
  await page.mouse.move(720, 450);
  for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 100); await sleep(250); if ((await probe(page)).scene >= 3) break; }
  const btn = await page.$('#ipad [data-action]');
  if (btn) await btn.click();
  await sleep(800);
  await page.mouse.move(100, 450);
  let leftScreen = false;
  for (let i = 0; i < 120; i++) {
    await page.mouse.wheel(0, 100); await sleep(150);
    const s = await probe(page);
    if (s.devTop + s.devH < 0) { leftScreen = true; break; }
  }
  const stuck = await probe(page);
  report('H-06a', 'После клика в iPad и прокрутки вниз iPad уходит с экрана (не «прилипает»)', leftScreen && !stuck.fixed, 'ушёл: ' + leftScreen + ', fixed: ' + stuck.fixed);
  await jump(page, start - 600);
  await page.mouse.move(720, 450);
  let maxScene = 0;
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 100); await sleep(250); maxScene = Math.max(maxScene, (await probe(page)).scene); if (maxScene >= 3) break; }
  report('H-06b', 'После возврата выше демо сценарий снова идёт прокруткой', maxScene >= 3, 'дошли до сцены ' + maxScene);
  await ctx.close();
}

// H-07. Читаемость: текст внутри iPad на 1440×900 не меньше 12 px на экране.
async function h07(browser) {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => window.PremiumIpad && window.PremiumIpad.enterFree && window.PremiumIpad.enterFree());
  await sleep(600);
  const min = await page.evaluate(() => {
    let m = 99;
    document.querySelectorAll('#botChat .b-row span, #botChat .b-title, #botChat .bubble p').forEach((el) => {
      const k = el.getBoundingClientRect().width / (el.offsetWidth || 1);
      const px = parseFloat(getComputedStyle(el).fontSize) * k;
      if (px > 0) m = Math.min(m, px);
    });
    return +m.toFixed(1);
  });
  report('H-07', 'Минимальный размер текста в чате iPad на 1440×900 ≥ 12 px', min >= 12, 'минимум ' + min + ' px');
  await ctx.close();
}

// H-08. Reduced motion: страница проходится колесом целиком, без пинов и ловушек.
async function h08(browser) {
  const { ctx, page } = await open(browser, { reduced: true });
  await page.mouse.move(720, 450);
  let prevY = -1, dead = 0, maxDead = 0;
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i < 400; i++) {
    await page.mouse.wheel(0, 150); await sleep(60);
    const y = await page.evaluate(() => scrollY);
    dead = Math.abs(y - prevY) < 5 ? dead + 1 : 0; maxDead = Math.max(maxDead, dead); prevY = y;
    if (y >= total - 5) break;
  }
  const end = await page.evaluate(() => scrollY >= document.documentElement.scrollHeight - innerHeight - 10);
  report('H-08', 'Reduced motion: колесо доводит до низа страницы без остановок', end && maxDead <= 2, 'низ достигнут: ' + end + ', подряд без движения: ' + maxDead);
  await ctx.close();
}

const server = startServer();
await mkdir(out, { recursive: true });
await sleep(600);
const browser = await chromium.launch({ executablePath: exe });
let consoleErrors = [];
try {
  const { ctx, errors } = await open(browser);
  await sleep(1000);
  consoleErrors = errors.slice();
  await ctx.close();
  await h01(browser);
  await h02(browser);
  await h03(browser);
  await tour(browser, 'H-04', '#heroTour');
  await tour(browser, 'H-05', '#tourBtn', async (page) => { await jump(page, (await pinStart(page)) + 5); });
  await h06(browser);
  await h07(browser);
  await h08(browser);
  report('H-09', 'Нет ошибок в консоли', consoleErrors.length === 0, consoleErrors.join(' | '));
} finally {
  await browser.close();
  if (server) server.kill();
}
await writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok).length;
console.log('\nИтого: ' + (results.length - failed) + ' из ' + results.length + ' пройдено');
process.exit(failed ? 1 : 0);
