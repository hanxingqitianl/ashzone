/* v4.2 规则测试（对应当前版本）：
   1) 角色页仓库 14×12 扩大填满右侧空白；格比口袋小；没有「推荐配装」
   2) 选武器时仓库里对应口径的子弹高亮；不同口径不高亮
   3) 主界面底栏「避难所」暂时不可点；菜单里交易和退出之间有「避难所」，点了进避难所
   4) 新地图：建筑 17 栋、垃圾桶可搜刮、树/路灯/长椅/油桶造景
   5) 「全部搜刮」只揭示不塞背包
   6) 站进撤离区自动读条撤离（不用按键），离开就停
   7) 出生点和两个撤离点距离够远
*/
const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, n, d) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n, JSON.stringify(d)); } };
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 810 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  const waitFor = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await sleep(150); } return false; };

  await page.goto(URL, { waitUntil: 'load' }); await sleep(900);
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'load' }); await sleep(900);

  // 3) 主界面按钮
  const tb = await page.evaluate(() => { const b = document.querySelector('#tbHome'); return { dis: b.disabled || getComputedStyle(b).pointerEvents === 'none', txt: b.textContent.trim() }; });
  ok(tb.dis && tb.txt.includes('避难所'), '主界面底栏「避难所」暂时不能点', tb);
  const menu = await page.evaluate(() => [...document.querySelectorAll('.tark-menu .tmenu')].map(b => b.textContent.trim()));
  const iS = menu.indexOf('避难所'), iY = menu.indexOf('退出'), iT = menu.indexOf('交易');
  ok(iS > iT && iS < iY, '主菜单：交易 → 避难所 → 退出', menu);

  // 首次：进入灰域 → 教程 → 跳过 → 角色页
  await page.click('#btnStart'); await sleep(500);
  await page.click('#btnTutSkip'); await sleep(700);
  ok(await page.evaluate(() => __ASH.mode) === 'char', '跳过教程进入角色页');

  // 1) 仓库与布局
  const ch = await page.evaluate(() => {
    const q = s => document.querySelector(s);
    const st = __ASH.meta.inv.stash;
    const grid = q('#chStashGrid'); const cols = (grid.style.gridTemplateColumns.match(/repeat\((\d+)/) || [0, st.cols])[1] * 1;
    const gb = grid.getBoundingClientRect(), nb = q('#chStashGrid').parentElement.getBoundingClientRect();
    const pc = q('#cePocket .chg-cell').getBoundingClientRect().width;
    const sc = (gb.width - (cols - 1) * 2) / cols;
    return { cols: st.cols, rows: st.rows, gridW: Math.round(gb.width), boxW: Math.round(nb.width), pc: Math.round(pc), sc: Math.round(sc), auto: !!q('#chAutoEquip'), mapTab: [...document.querySelectorAll('#chTabs .ch-tab')].some(t => t.textContent.includes('地图')) };
  });
  ok(ch.cols === 14 && ch.rows === 12 && ch.gridW > 560 && ch.gridW < ch.boxW, '仓库 14×12，格子铺满角色页右侧', ch);
  ok(ch.sc === ch.pc, '口袋格子与仓库格子同尺寸', ch);
  ok(!ch.auto, '「推荐配装」按钮已删除');
  ok(!ch.mapTab, '角色页没有「地图」页签');

  // 2) 高亮适配子弹
  await page.evaluate(() => { __ASH.stashAddItem('rifle', 1); __ASH.stashAddItem('ammo545', 30); __ASH.stashAddItem('ammo9', 20); __ASH.renderCharScreen(); }); await sleep(200);
  const rid = await page.evaluate(() => __ASH.meta.inv.stash.items.find(i => i.id === 'rifle').uid);
  await page.evaluate(uid => document.querySelector(`#chStashGrid .sitem[data-uid="${uid}"]`).click(), rid); await sleep(250);
  const hl = await page.evaluate(() => ({ n: document.querySelectorAll('#chStashGrid .sitem.ammo-hl').length, titles: [...document.querySelectorAll('#chStashGrid .sitem.ammo-hl')].map(e => e.title) }));
  ok(hl.n === 1 && hl.titles[0].includes('5.45'), '选中 AK-74N → 仓库里 5.45×39 子弹高亮（别的口径不高亮）', hl);
  await page.screenshot({ path: path.join(SHOTS, '240-v42-char.png') });

  // 4) 地图
  const w = await page.evaluate(() => ({ b: __ASH.BUILDINGS.length, conts: __ASH.raid.containers.length, kill: 0 }));
  const cs = await page.evaluate(() => { const m = {}; for (const c of __ASH.raid.containers) m[c.kind] = (m[c.kind] || 0) + 1; return m; });
  ok(w.b >= 17 && (cs.trashbin || 0) >= 8, '建筑扩到 ' + w.b + ' 栋，马路边有可搜刮的垃圾桶', cs);

  // 5) 全部搜刮只揭示
  await page.evaluate(() => { __ASH.startRaid(); }); await sleep(1200);
  const rb = await page.evaluate(() => { const p = __ASH.player(); const c = { kind: 'crate', name: '测试箱', x: p.x + 8, y: p.y + 8, sortY: p.y, items: [{ id: 'bandage', count: 1 }, { id: 'rifle', count: 1 }], fixed: [], table: '', tx: 0, ty: 0 }; __ASH.raid.containers.push(c); window.__c = c; __ASH.openLoot(c); return { mode: __ASH.mode, n: c.items.length, pk: __ASH.carrAll(__ASH.player()).length }; });
  ok(rb.mode === 'loot' && rb.n === 2, '打开测试容器');
  await page.click('#btnTakeAll'); await sleep(500);
  await waitFor(() => window.__c.items.every(i => i.known) && !__ASH.lootBusy && !__ASH.lootAuto, 20000);
  const af = await page.evaluate(() => ({ n: __c.items.length, pk: __ASH.carrAll(__ASH.player()).length, known: __c.items.every(i => i.known) }));
  ok(af.n === 2 && af.pk === rb.pk && af.known, '「全部搜刮」只把未知物资揭示出来，不塞背包', af);
  await page.keyboard.press('Escape'); await sleep(300);

  // 6) 自动读条撤离（站在区域内，不按键）
  const z = await page.evaluate(() => { const z = __ASH.raid.zones[0]; __ASH.teleport(z.cx, z.cy); return { name: z.name }; });
  const grew = await waitFor(() => (__ASH.raid.extractProgress || 0) > 0.3, 6000);
  ok(grew, '站进撤离区 → 自动开始读条（无需按键）', z);
  await page.screenshot({ path: path.join(SHOTS, '242-v42-extract.png') });
  // 离开区域 → 进度清零
  await page.evaluate(() => { __ASH.teleport(768, 672); }); await sleep(700);
  const ep0 = await page.evaluate(() => __ASH.raid.extractProgress || 0);
  ok(ep0 === 0, '走出撤离区 → 进度清零', ep0);
  await page.evaluate(() => { const z = __ASH.raid.zones[0]; __ASH.teleport(z.cx, z.cy); });
  const done = await waitFor(() => __ASH.mode === 'result', 60000);
  ok(done, '站在撤离区不动 → 自动读完条撤离成功', await page.evaluate(() => ({ mode: __ASH.mode, ep: __ASH.raid.extractProgress })));

  // 7) 出生点/撤离点距离
  const dist = await page.evaluate(() => { let mn = 1e9, av = 0; for (let i = 0; i < 120; i++) { const sp = __ASH.chooseSpawn(); const zs = __ASH.chooseExits(sp.x, sp.y); const d = Math.min(...zs.map(z => Math.hypot(z.cx - sp.x, z.cy - sp.y))); if (d < mn) mn = d; av += d; } return { mn: Math.round(mn), av: Math.round(av / 120) }; });
  ok(dist.mn > 520 && dist.av > 800, '120 次随机：撤离点离出生点最近也有 ' + dist.mn + ' 像素（平均 ' + dist.av + '）', dist);

  ok(errs.length === 0, '控制台无报错', errs.slice(0, 3));
  console.log('RESULT', pass, 'passed,', fail, 'failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
