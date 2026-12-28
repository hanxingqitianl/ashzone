const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ashzone_meta_v1')) localStorage.setItem('ashzone_meta_v1', JSON.stringify({ unlimited: false })); } catch (e) {} });
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'load' }); await sleep(900);
  console.log('first title:', await page.evaluate(() => ({ btn: document.querySelector('#btnStart').textContent, skip: !document.querySelector('#btnSkipTut').classList.contains('hidden') })));
  await page.screenshot({ path: path.join(SHOTS, '60-mobile-first-title.png') });
  await page.tap('#btnStart'); await sleep(800);
  console.log('tut started:', await page.evaluate(() => ({ mode: __ASH.mode, step: __ASH.raid.tut && __ASH.raid.tut.step, box: !document.querySelector('#tutBox').classList.contains('hidden') })));
  await page.screenshot({ path: path.join(SHOTS, '61-mobile-tutorial.png') });
  // 触屏：点“跳过教程”
  await page.tap('#btnTutSkip'); await sleep(400);
  console.log('after skip:', await page.evaluate(() => ({ mode: __ASH.mode, hub: document.querySelector('#screenTitle').classList.contains('hub'), btn: document.querySelector('#btnStart').textContent, tutDone: __ASH.meta.tutDone })));
  await page.screenshot({ path: path.join(SHOTS, '62-mobile-warehouse.png') });
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
