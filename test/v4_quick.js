const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await page.setViewport({ width: 1440, height: 810 });
  await page.goto(URL + '?t=12:00&w=clear', { waitUntil: 'load' }); await sleep(700);
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'load' }); await sleep(700);
  console.log('after load mode=', await page.evaluate(() => __ASH.mode));
  await page.click('#btnStart'); await sleep(500);
  console.log('tutorial mode=', await page.evaluate(() => __ASH.mode));
  await page.click('#btnTutSkip'); await sleep(600);
  console.log('after skip mode=', await page.evaluate(() => __ASH.mode));
  await page.screenshot({ path: path.join(SHOTS, '200-char-guide.png') });
  await page.click('#chGuideClose').catch(() => {}); await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, '201-char.png') });
  const st = await page.evaluate(() => ({
    slots: [...document.querySelectorAll('#chGear .cslot')].map(e => e.dataset.cslot + ':' + e.textContent.replace(/\s+/g, ' ').trim()),
    hot: [...document.querySelectorAll('#chHotbar [data-hotkey]')].map(e => e.dataset.hotkey + ':' + (e.title || '')),
    tabs: [...document.querySelectorAll('#chTabs .ch-tab')].map(e => e.textContent.trim()),
    detailHint: document.querySelector('#chDetail').textContent.trim().slice(0, 40)
  }));
  console.log(JSON.stringify(st, null, 1));
  // select a stash item (the first non-ammo) and screenshot detail
  await page.evaluate(() => { const s = document.querySelector('#chStashGrid .sitem'); if (s) s.click(); });
  await sleep(300); await page.screenshot({ path: path.join(SHOTS, '202-char-sel.png') });
  await page.click('#chDeploy'); await sleep(600);
  const rs = await page.evaluate(() => ({
    mode: __ASH.mode, pos: [Math.round(__ASH.player().x), Math.round(__ASH.player().y)],
    enemies: __ASH.enemies().length, teams: __ASH.enemies().reduce((a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a; }, {}),
    zones: (__ASH.raid.zones || []).map(z => z.name + '@' + Math.round(z.cx) + ',' + Math.round(z.cy)),
    pockets: __ASH.player().pockets.items.length, bag: __ASH.player().bp.items.length,
    wb: document.querySelector('#weaponBar').textContent.replace(/\s+/g, ' ').trim().slice(0, 160),
    revealed: Array.from(__ASH.raid.revealed || []).filter(Boolean).length, total: (__ASH.raid.revealed || []).length
  }));
  console.log(JSON.stringify(rs, null, 1));
  await page.screenshot({ path: path.join(SHOTS, '203-raid.png') });
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
