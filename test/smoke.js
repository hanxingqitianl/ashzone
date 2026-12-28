const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const fs = require('fs');
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// EDGE 由 ./_env 解析（可用环境变量 EDGE_PATH 覆盖）

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ashzone_meta_v1')) localStorage.setItem('ashzone_meta_v1', JSON.stringify({ unlimited: false })); } catch (e) {} });
  await page.setViewport({ width: 1440, height: 810, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(1400);
  console.log('title mode =', await page.evaluate(() => window.__ASH && window.__ASH.mode));
  await page.screenshot({ path: path.join(SHOTS, '01-title.png') });

  await page.click('#btnStart');
  await sleep(700);
  console.log('after start =', await page.evaluate(() => ({ mode: __ASH.mode, p: { x: __ASH.player().x, y: __ASH.player().y, hp: __ASH.player().hp }, enemies: __ASH.enemies().length, containers: __ASH.containers().length })));
  await page.screenshot({ path: path.join(SHOTS, '02-gameplay.png') });

  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
