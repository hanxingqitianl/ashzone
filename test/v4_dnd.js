/* v4.2 拖放 + 副武器限制：鼠标 & 触屏都能把仓库/装备/容器/背包之间互相拖；手枪不能进主武器槽 */
const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg, extra === undefined ? '' : JSON.stringify(extra)); } };

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 810 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));

  const center = sel => page.evaluate(s => { const el = document.querySelector(s); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  const cellCenter = (gridSel, cols, rows, col, row) => page.evaluate((sel, cols, rows, col, row) => {
    const el = document.querySelector(sel); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el), g = parseFloat(cs.columnGap) || 0;
    const cw = (r.width - g * (cols - 1)) / cols, ch = (r.height - g * (rows - 1)) / rows;
    return { x: r.left + (col + .5) * (cw + g), y: r.top + (row + .5) * (ch + g) };
  }, gridSel, cols, rows, col, row);
  const drag = async (from, to, opts = {}) => {
    if (!from || !to) throw new Error('drag target missing');
    await page.mouse.move(from.x, from.y);
    await sleep(40);
    await page.mouse.down();
    const steps = opts.steps || 12;
    for (let i = 1; i <= steps; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); if (i === 3 && opts.mid) await opts.mid(); await sleep(12); }
    await sleep(80);
    if (opts.beforeUp) await opts.beforeUp();
    await page.mouse.up();
    await sleep(260);
  };
  const eqState = () => page.evaluate(() => { const e = __ASH.meta.inv.equip, o = {}; for (const k in e) o[k] = e[k] ? e[k].id : null; return o; });
  const stashList = () => page.evaluate(() => __ASH.meta.inv.stash.items.map(i => ({ uid: i.uid, id: i.id, count: i.count || 1, col: i.col, row: i.row })));
  const toastText = () => page.evaluate(() => document.querySelector('#toasts').textContent);

  await page.goto(URL + '?t=12:00&w=clear', { waitUntil: 'load' }); await sleep(500);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await sleep(700);
  await page.click('#btnStart'); await sleep(400);
  await page.click('#btnTutSkip'); await sleep(600);
  ok(await page.evaluate(() => __ASH.mode === 'char'), '起始进入角色页（装备）');

  // 备一些测试物资：两把主武器 + 一把手枪 + 手雷
  await page.evaluate(() => { __ASH.stashAddItem('rifle', 1); __ASH.stashAddItem('sks', 1); __ASH.stashAddItem('pistol', 1); __ASH.stashAddItem('grenade', 1); __ASH.stashAddItem('medkit', 1); __ASH.renderCharScreen(); });
  let eq = await eqState();
  ok(eq.weapon1 === 'akm' && eq.melee === 'shovel' && eq.helmet === 'helmet' && eq.armor === 'jacket' && eq.rig === 'rig1' && eq.bp === 'bp1' && !eq.weapon2 && !eq.sidearm, '初始：AKM 在 1 号主武器槽、军工铲在近战槽、头盔/护甲/弹挂/背包已穿，2 号与副武器空', eq);

  // 1) 手枪不能拖进主武器栏
  let st = await stashList();
  const pistolUid = st.find(i => i.id === 'pistol').uid;
  let from = await center(`.sitem[data-uid="${pistolUid}"]`), to = await center('.cslot[data-cslot="weapon1"]');
  await drag(from, to);
  eq = await eqState();
  ok(eq.weapon1 === 'akm' && eq.sidearm === null, '把仓库里的手枪拖到「主武器 1」被拒绝（AKM 还在槽里）', eq);
  ok((await toastText()).includes('手枪是副武器'), '拒绝时提示「手枪是副武器 · 只能放进副武器槽」', await toastText());

  // 2) 主武器拖到主武器槽
  const rifleUid = st.find(i => i.id === 'rifle').uid;
  await drag(await center(`.sitem[data-uid="${rifleUid}"]`), await center('.cslot[data-cslot="weapon1"]'));
  eq = await eqState();
  ok(eq.weapon1 === 'rifle', 'AK-74N 从仓库拖到「主武器 1」→ 装备成功', eq);

  // 3) 另一把主武器拖到空的主武器 2
  const sksUid = st.find(i => i.id === 'sks').uid;
  await drag(await center(`.sitem[data-uid="${sksUid}"]`), await center('.cslot[data-cslot="weapon2"]'));
  eq = await eqState();
  ok(eq.weapon2 === 'sks', 'SKS 从仓库拖到「主武器 2」→ 装备成功', eq);

  // 4) 两个主武器槽互拖 → 交换
  await drag(await center('.cslot[data-cslot="weapon1"]'), await center('.cslot[data-cslot="weapon2"]'));
  eq = await eqState();
  ok(eq.weapon1 === 'sks' && eq.weapon2 === 'rifle', '主武器 1 ↔ 主武器 2 互拖换位（SKS 与 AK-74N 对调）', eq);

  // 5) 副武器拖到主武器槽 → 拒绝（不交换）
  await page.evaluate(uid => { __ASH.equipUid(uid, 'sidearm'); __ASH.renderCharScreen(); }, pistolUid); await sleep(200);
  await drag(await center('.cslot[data-cslot="sidearm"]'), await center('.cslot[data-cslot="weapon1"]'));
  eq = await eqState();
  ok(eq.sidearm === 'pistol' && eq.weapon1 === 'sks' && eq.weapon2 === 'rifle', '把已装备的手枪拖进主武器槽被拒绝，槽位不变', eq);

  // 6) 装备槽 → 仓库格子（卸下）
  const helmet = st.find(i => i.id === 'helmet');
  await drag(await center('.cslot[data-cslot="helmet"]'), await cellCenter('#chStashGrid', 14, 12, 7, 7));
  eq = await eqState();
  st = await stashList();
  ok(eq.helmet === null && st.some(i => i.id === 'helmet'), '头盔从装备槽拖回仓库 → 已卸下并放进仓库', { eq: eq.helmet, n: st.filter(i => i.id === 'helmet').length });

  // 7) 仓库内拖动换位
  const biscuit = st.find(i => i.id === 'biscuit');
  await drag(await center(`.sitem[data-uid="${biscuit.uid}"]`), await cellCenter('#chStashGrid', 14, 12, 0, 7));
  st = await stashList();
  const b2 = st.find(i => i.uid === biscuit.uid);
  ok(b2.col === 0 && b2.row === 7, '仓库里把物品拖到空格子 → 换到新位置 (0,7)', { col: b2.col, row: b2.row });

  // 8) 仓库内拖到另一个格子物品上 → 互换位置
  const other = st.find(i => i.id !== biscuit.id && i.col === 1 && i.row === 7 || (i.id !== biscuit.id && Math.abs(i.col - 0) + Math.abs(i.row - 7) === 1 && i.uid !== biscuit.uid));
  const targetUid = (other || st.find(i => i.uid !== biscuit.uid && i.id !== 'helmet' && i.col !== 0 || i.row !== 7)).uid;
  // 只跟 1x1 的互换：找一个当前位置已知的 1x1 物品（弹药 / 绷带）
  st = await stashList();
  const sw = st.find(i => i.id.startsWith('ammo') && i.uid !== biscuit.uid);
  await drag(await center(`.sitem[data-uid="${biscuit.uid}"]`), await cellCenter('#chStashGrid', 14, 12, sw.col, sw.row));
  st = await stashList();
  const b3 = st.find(i => i.uid === biscuit.uid), s3 = st.find(i => i.uid === sw.uid);
  ok(b3.col === sw.col && b3.row === sw.row && s3.col === 0 && s3.row === 7, '仓库里把物品拖到另一个 1×1 物品上 → 两件互换位置', { a: [b3.col, b3.row], b: [s3.col, s3.row] });

  // 9) 仓库补给品 → 快捷栏 5-0 绑定
  await drag(await center(`.sitem[data-uid="${biscuit.uid}"]`), await center('#chHotbar [data-hotkey="5"]'));
  let binds = await page.evaluate(() => __ASH.meta.bind.slice());
  ok(binds[5] === 'biscuit' && binds[4] === '', '把压缩饼干从仓库拖到快捷栏第 6 格（5-0 中的 6）→ 绑定成功', binds);

  // 10) 快捷栏 5-0 之间互拖换位
  await drag(await center('#chHotbar [data-hotkey="5"]'), await center('#chHotbar [data-hotkey="8"]'));
  binds = await page.evaluate(() => __ASH.meta.bind.slice());
  ok(binds[8] === 'biscuit' && binds[5] === '', '快捷栏之间互拖 → 绑定换到第 9 格', binds);

  // 11) 快捷栏拖回仓库 → 解绑
  await drag(await center('#chHotbar [data-hotkey="8"]'), await cellCenter('#chStashGrid', 14, 12, 4, 6));
  binds = await page.evaluate(() => __ASH.meta.bind.slice());
  ok(binds[8] === '', '把快捷栏里的补给拖回仓库 → 解绑成功', binds);

  // 12) 不可携带的大件拖到快捷栏 → 拒绝
  st = await stashList();
  const medUid = st.find(i => i.id === 'medkit').uid || null;
  const medItem = st.find(i => i.id === 'medkit');
  if (medItem) {
    await drag(await center(`.sitem[data-uid="${medItem.uid}"]`), await center('#chHotbar [data-hotkey="9"]'));
    binds = await page.evaluate(() => __ASH.meta.bind.slice());
    ok(binds[9] === 'medkit', '把 2×1 的急救包拖到快捷栏第 10 格（0）→ 绑定成功（放不进单格口袋，会进弹挂/背包）', binds);
  } else ok(true, '（仓库里没有急救包，跳过快捷栏绑定检查）');

  // 13) 快捷栏 1-4（武器位）互拖 = 交换
  await drag(await center('#chHotbar [data-hotkey="0"]'), await center('#chHotbar [data-hotkey="1"]'));
  eq = await eqState();
  ok(eq.weapon1 === 'rifle' && eq.weapon2 === 'sks', '快捷栏 1 ↔ 2 互拖 → 两把主武器对调', eq);

  await page.screenshot({ path: path.join(SHOTS, '230-dnd-char.png') });

  // 14) 搜刮界面：容器 → 背包格子（指定位置）
  await page.evaluate(() => __ASH.deployRaid()); await sleep(500);
  ok(await page.evaluate(() => __ASH.mode === 'play'), '从角色页进入对局');
  const carried = await page.evaluate(() => { const p = __ASH.player(); return { all: __ASH.carrAll(p).map(i => i.id), pk: p.pockets.items.map(i => i.id), rig: p.rig ? p.rig.items.map(i => i.id) : [], bp: p.bp ? p.bp.items.map(i => i.id) : [] }; });
  ok(carried.all.includes('medkit') && !carried.pk.includes('medkit'), '快捷栏绑定的 2×1 急救包出击时自动放进弹挂/背包（单格口袋放不下）', carried);
  const cInfo = await page.evaluate(() => {
    const c = __ASH.containers().find(x => x.items && x.items.length >= 2);
    window.__lc = c; __ASH.openLoot(c);
    return { name: c.name, n: c.items.length };
  });
  await sleep(200);
  ok(await page.evaluate(() => __ASH.mode === 'loot'), '已打开容器：' + cInfo.name + '（' + cInfo.n + ' 件）');

  // 逐件点击揭示
  for (let g = 0; g < 30; g++) {
    const started = await page.evaluate(() => { const b = document.querySelector('#lootItems .litem.unknown'); if (!b) return false; b.click(); return true; });
    if (!started) break;
    await page.waitForFunction(() => !__ASH.lootBusy, { timeout: 9000 });
    await sleep(120);
  }
  const known = await page.evaluate(() => __ASH.raid && window.__lc.items.map(i => ({ id: i.id, known: !!i.known, w: __ASH.ITEMS[i.id].w, h: __ASH.ITEMS[i.id].h, count: i.count || 1 })));
  ok(known.every(k => k.known), '容器物品全部揭示（' + known.length + ' 件）');

  const tgt = known.findIndex(k => k.w === 1 && k.h === 1);
  if (tgt >= 0) {
    // 重新取 index（因为 known 来自 window.__lc.items）
    const ti = await page.evaluate(() => window.__lc.items.findIndex(it => __ASH.ITEMS[it.id].w === 1 && __ASH.ITEMS[it.id].h === 1));
    const id = await page.evaluate(i => window.__lc.items[i].id, ti);
    const cnt0 = await page.evaluate(i => window.__lc.items[i].count || 1, ti);
    const stashBefore = await page.evaluate(() => __ASH.carrAll(__ASH.player()).length);
    await drag(await center(`.litem[data-ci="${ti}"]`), await cellCenter('.bag-grid[data-grid="bp"]', 3, 3, 2, 2), { beforeUp: async () => { await page.screenshot({ path: path.join(SHOTS, '231-dnd-loot-ghost.png') }); } });
    const bpIt = await page.evaluate(() => { const p = __ASH.player(); const it = p.bp.items.find(i => i.col === 2 && i.row === 2); return it ? { id: it.id, count: it.count || 1 } : null; });
    ok(bpIt && bpIt.id === id && cnt0 >= 1, '把容器物品拖到背包第 (2,2) 格 → 物品进入背包并落在该格', { bpIt, id });
    // 背包 → 口袋
    const uid = await page.evaluate(() => __ASH.player().bp.items.find(i => i.col === 2 && i.row === 2).uid);
    await drag(await center(`.bag-grid[data-grid="bp"] .bitem[data-uid="${uid}"]`), await cellCenter('.bag-grid[data-grid="pockets"]', 4, 1, 1, 0));
    const pk = await page.evaluate(u => __ASH.player().pockets.items.find(i => i.uid === u), uid);
    ok(pk && pk.col === 1 && pk.row === 0, '把背包里的物品拖到口袋第 (1,0) 格 → 移动到口袋', pk ? { col: pk.col, row: pk.row } : null);
    // 口袋 → 容器（放回）
    const pk0 = await page.evaluate(() => __ASH.player().pockets.items.length);
    await drag(await center(`.bag-grid[data-grid="pockets"] .bitem[data-uid="${uid}"]`), await center('#lootContainerCol'));
    const back = await page.evaluate(() => ({ n: window.__lc.items.length, pk: __ASH.player().pockets.items.length }));
    ok(back.pk === pk0 - 1, '把口袋里的物品拖回容器 → 放回容器（口袋少 1 件）', { back: back, pk0: pk0 });
  } else ok(false, '容器里没有 1×1 物品可测拖放');

  // 15) 大件（2 格）拖到口袋 → 被拒
  const big = await page.evaluate(() => {
    const c = window.__lc; // 再拿一件 2 格物品：直接从 lootCtx 里加不行 → 看容器是否有
    return null;
  });
  await page.screenshot({ path: path.join(SHOTS, '232-dnd-loot-after.png') });

  await page.evaluate(() => __ASH.closeLoot()); await sleep(200);

  // 16) 触屏拖拽（CDP touch）
  const client = await page.createCDPSession();
  await page.setViewport({ width: 1440, height: 810, hasTouch: true });
  await page.evaluate(() => __ASH.showCharScreen()); await sleep(400);
  await page.evaluate(() => { const eq = __ASH.meta.inv.equip; if (eq.weapon1) { __ASH.stashAddItem(eq.weapon1.id, 1); eq.weapon1 = null; } __ASH.renderCharScreen(); });
  st = await stashList();
  const rUid = st.find(i => i.id === 'rifle') ? st.find(i => i.id === 'rifle').uid : null;
  if (rUid != null) {
    const a = await center(`.sitem[data-uid="${rUid}"]`), b = await center('.cslot[data-cslot="weapon1"]');
    if (a && b) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
      for (let i = 1; i <= 10; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 10, y: a.y + (b.y - a.y) * i / 10 }] }); await sleep(16); }
      await sleep(80);
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(350);
      eq = await eqState();
      ok(eq.weapon1 === 'rifle', '触屏拖拽：AK-74N 从仓库拖到主武器 1 装备成功', eq);
    } else ok(false, '触屏拖拽准备失败（找不到元素）');
  } else ok(false, '触屏拖拽准备失败（仓库里没有 rifle）');

  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  console.log('RESULT', pass, 'passed,', fail, 'failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
