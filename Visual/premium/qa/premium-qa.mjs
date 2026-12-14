import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const shots = path.join(here, 'shots');
const port = Number(process.env.PORT || 8910);
const base = process.env.BASE_URL || 'http://127.0.0.1:' + port;

const sizes = [
  [1440, 900],
  [1280, 800],
  [1180, 820],
  [820, 1180],
  [390, 844],
];

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function startServer() {
  if (process.env.BASE_URL) return null;
  const child = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: root,
    stdio: 'ignore',
  });
  return child;
}

async function prepare(page) {
  await page.addInitScript(function () {
    sessionStorage.setItem('premium-loader-seen', '1');
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base + '/premium/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(function () {
    return window.ScrollTrigger && window.PremiumIpad && window.gsap;
  });
  await page.waitForFunction(function () {
    var pin = window.ScrollTrigger.getById('productPin');
    return Boolean(pin);
  });
  await sleep(400);
}

async function ipadRatio(page) {
  return page.evaluate(function () {
    var node = document.getElementById('ipad');
    if (!node) return 0;
    var box = node.getBoundingClientRect();
    var height = window.innerHeight;
    var visible = Math.min(box.bottom, height) - Math.max(box.top, 0);
    if (box.height <= 0) return 0;
    return Math.max(0, visible) / box.height;
  });
}

async function shot(page, width, height) {
  await page.setViewportSize({ width: width, height: height });
  await page.addInitScript(function () {
    sessionStorage.setItem('premium-loader-seen', '1');
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base + '/premium/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(function () { return window.PremiumIpad && !document.getElementById('loader'); });
  await sleep(1600);
  const file = path.join(shots, width + 'x' + height + '.png');
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function checkD01(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  await page.click('#heroTour');
  await sleep(2500);
  const ratio = await ipadRatio(page);
  const moved = await page.evaluate(function () {
    var clock = document.getElementById('ipadClock');
    var chat = document.getElementById('botChat');
    var text = chat ? chat.innerText : '';
    var clockText = clock ? clock.textContent : '';
    return clockText.indexOf('09:') === 0 || text.indexOf('Дайджест') !== -1 || text.indexOf('612') !== -1;
  });
  if (moved && ratio < 0.6) {
    throw new Error('сценарий пошёл при видимости iPad ' + ratio.toFixed(2));
  }
}

async function checkD02(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  const distance = await page.evaluate(function () {
    var pin = window.ScrollTrigger.getById('productPin');
    return { span: pin.end - pin.start, expected: Math.round(window.innerHeight * 0.6) };
  });
  // Пин больше не прокручивает сцены: это короткая зона захвата, 0.6 экрана.
  if (Math.abs(distance.span - distance.expected) > 40) {
    throw new Error('длина пина ' + Math.round(distance.span) + ' px, ожидалось около ' + distance.expected);
  }
}

async function checkD03(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  await page.evaluate(function () {
    var stage = document.getElementById('ipadStage');
    var top = stage.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top - window.innerHeight * 0.25);
  });
  await sleep(600);
  await page.evaluate(function () {
    var button = document.querySelector('[data-action="ask:gap"]');
    if (button) button.click();
  });
  await sleep(400);
  await sleep(300);
  const killed = await page.evaluate(function () {
    return !window.ScrollTrigger.getById('productPin');
  });
  if (killed) throw new Error('клик внутри демо снял pin через pin.kill');
}

async function checkD04(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  await page.evaluate(function () {
    var button = document.querySelector('[data-action="tab:digest"]');
    if (button) button.click();
  });
  await page.waitForFunction(function () {
    var chat = document.getElementById('botChat');
    if (!chat) return false;
    return chat.innerText.replace(/\s/g, '').indexOf('612400₽') !== -1;
  }, { timeout: 6000 });
}

async function checkD05(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  await page.evaluate(function () {
    var button = document.querySelector('[data-action="tab:payments"]');
    if (button) button.click();
  });
  await sleep(2400);
  const hidden = await page.evaluate(function () {
    var chat = document.querySelector('.chat');
    var last = chat.querySelector('.msg:last-child');
    if (!chat || !last) return true;
    var chatBox = chat.getBoundingClientRect();
    var lastBox = last.getBoundingClientRect();
    return lastBox.top < chatBox.top - 8 || lastBox.top > chatBox.bottom - 8;
  });
  if (hidden) throw new Error('последнее сообщение вне видимой области чата');
}

async function checkD13(page) {
  const hits = [];
  page.on('request', function (req) {
    const url = req.url();
    if (url.indexOf('fonts.googleapis.com') !== -1 || url.indexOf('fonts.gstatic.com') !== -1) {
      hits.push(url);
    }
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  const button = await page.evaluate(function () {
    var node = document.querySelector('.button');
    return getComputedStyle(node).backgroundColor;
  });
  if (button !== 'rgb(15, 118, 110)') {
    throw new Error('фон кнопки ' + button);
  }
  if (hits.length) throw new Error('внешний шрифт: ' + hits.join(' '));
}

async function checkD07(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  const wide = await page.evaluate(function () {
    var device = document.getElementById('ipad');
    var body = device.querySelector('.device-body');
    var box = body.getBoundingClientRect();
    var bezel = parseFloat(getComputedStyle(device).getPropertyValue('--bezel'));
    return {
      h: box.height,
      bezel: bezel,
      expected: device.getBoundingClientRect().width * 0.0416,
      orient: device.getAttribute('data-orient'),
      shine: Boolean(document.querySelector('.ipad-shine')),
      devices: document.querySelectorAll('.device').length,
      ratio: box.width / box.height,
    };
  });
  if (wide.shine) throw new Error('блик поверх экрана остался');
  if (wide.devices < 2) throw new Error('компонентов ' + wide.devices);
  if (wide.orient !== 'landscape') throw new Error('ориентация ' + wide.orient);
  if (wide.h < 240) throw new Error('высота ' + Math.round(wide.h));
  if (Math.abs(wide.bezel - wide.expected) > 1.5) throw new Error('рамка ' + wide.bezel);
  if (Math.abs(wide.ratio - 1.387) > 0.04) throw new Error('пропорция ' + wide.ratio.toFixed(3));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(function () { window.dispatchEvent(new Event('resize')); });
  await sleep(400);
  const narrow = await page.evaluate(function () {
    var device = document.getElementById('ipad');
    var box = device.querySelector('.device-body').getBoundingClientRect();
    return { orient: device.getAttribute('data-orient'), ratio: box.width / box.height };
  });
  if (narrow.orient !== 'portrait') throw new Error('на 390px ' + narrow.orient);
  if (Math.abs(narrow.ratio - 0.721) > 0.05) throw new Error('портрет ' + narrow.ratio.toFixed(3));
}

const checks = [
  ['D-01', checkD01],
  ['D-02', checkD02],
  ['D-03', checkD03],
  ['D-04', checkD04],
  ['D-05', checkD05],
  ['D-13', checkD13],
  ['D-07', checkD07],
];

const server = startServer();
let failed = 0;
const browser = await chromium.launch({ headless: true });
try {
  if (!process.env.BASE_URL) await sleep(400);
  await mkdir(shots, { recursive: true });
  const page = await browser.newPage();
  for (const pair of sizes) {
    const file = await shot(page, pair[0], pair[1]);
    console.log('скриншот ' + file);
  }
  for (const item of checks) {
    const name = item[0];
    const run = item[1];
    try {
      await run(page);
      console.log(name + ' PASS');
    } catch (error) {
      failed += 1;
      console.log(name + ' FAIL ' + error.message);
    }
  }
} finally {
  await browser.close();
  if (server) server.kill();
}

if (failed) {
  console.log('провалов: ' + failed);
  process.exit(1);
}
console.log('D-01…D-05 пройдены');
