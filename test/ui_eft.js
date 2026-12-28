// EFT 风界面截图与布局检查（桌面 + 触屏横屏）
const { puppeteer, EDGE } = require('./_env');
const { pathToFileURL } = require('url');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
// EDGE 由 ./_env 解析（可用环境变量 EDGE_PATH 覆盖）

async function run(browser, label, vp, touch, prefix){
  const page = await browser.newPage();
  await page.setViewport({ ...vp, deviceScaleFactor: vp.dpr || 1, isMobile: touch, hasTouch: touch });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  const shot = n => page.screenshot({ path: path.join(SHOTS, prefix + '-' + n + '.png') });
  const info = () => page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { mode: __ASH.mode, actions: r('.title-actions'), stats: r('#titleStats'), card: r('#screenStash .stash-card'), cols: r('#screenStash .stash-cols'), grid: r('#stashGrid'), scrollW: document.documentElement.scrollWidth, innerW: innerWidth, innerH: innerHeight };
  });
  const click = async sel => { if (touch) await page.tap(sel); else await page.click(sel); await sleep(450); };
  await page.goto(URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await sleep(900);
  console.log(`[${label}] title`, JSON.stringify(await info()));
  await shot('main-fresh');
  await click('#btnSkipTut');
  await page.evaluate(() => __ASH.showStashScreen()); await sleep(350);
  console.log(`[${label}] stash`, JSON.stringify(await info()));
  await shot('stash');
  await click('#btnHome');
  console.log(`[${label}] hub menu`, await page.evaluate(() => ({ mode: __ASH.mode, hub: document.querySelector('#screenTitle').classList.contains('hub'), h1: document.querySelector('#titleH1').textContent, btn: document.querySelector('#btnStart').textContent.trim(), tutVisible: !document.querySelector('#btnTut').classList.contains('hidden') })));
  await shot('main-hub');
  await click('#btnStart');
  await shot('deploy');
  await page.evaluate(() => __ASH.showStashScreen()); await sleep(350);
  console.log(`[${label}] stash again`, JSON.stringify(await info()));
  const hasItem = await page.$('#stashGrid .sitem'); if (hasItem) { await hasItem.click(); await sleep(300); await shot('stash-sel'); }
  const hasGuide = await page.evaluate(() => !document.querySelector('#stGuide').classList.contains('hidden'));
  if (hasGuide) { await click('#btnGuideClose'); await shot('stash-noguide'); }
  await click('#btnTrade'); await sleep(200); await shot('trade');
  await click('#btnTradeClose');
  await page.evaluate(() => __ASH.showStashScreen()); await sleep(300);
  await click('#btnQuests'); await sleep(200); await shot('quests');
  await click('#btnQuestBack');
  console.log(`[${label}] errors:`, errs.length ? errs.join(' | ') : 'none');
  await page.close();
  return errs.length;
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
  let bad = 0;
  bad += await run(browser, 'desktop 1440x810', { width: 1440, height: 810 }, false, '130-desktop');
  bad += await run(browser, 'mobile 844x390', { width: 844, height: 390, dpr: 2 }, true, '131-mobile');
  await browser.close();
  console.log(bad ? 'ERRORS FOUND: ' + bad : 'ALL UI SCREENSHOTS OK');
})().catch(e => { console.error('FATAL', e); process.exit(1); });
