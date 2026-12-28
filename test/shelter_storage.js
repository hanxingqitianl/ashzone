'use strict';
// v4.5 避难所「仓库」设施 + 仓库扩容：
//   1) 数据：storage 设施存在、Lv0 仓库 14×12、Lv1 14×16
//   2) 场景：chips 7 个（含 仓库 Lv0）、走到入口大厅的货架前出提示、面板里写清两档效果
//   3) 升级：材料不足被拒 → 给够材料升到 Lv1 → 仓库 14×16（能多放 56 格）
//   4) 旧档：storage 已 Lv1 但 stash.rows 还是 12 时，开档自动抬到 16
//   5) 持久化 + 角色页仓库网格 224 格 + 手机视口不溢出
const { launch, open, T, sleep, SHOTS } = require('./_cur');
const path = require('path');

(async () => {
  const browser = await launch();
  const page = await open(browser);
  const t = T(browser);
  const ev = fn => page.evaluate(fn);
  const js = async (fn, arg) => page.evaluate(fn, arg);
  const waitFor = async (fn, ms = 6000, step = 100) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { let v = false; try { v = await ev(fn); } catch (e) {} if (v) return v; await sleep(step); } return false; };

  await js(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });

  // --- 1. 数据 ---
  const data = await js(() => {
    const A = __ASH;
    return {
      ids: A.SHELTER_FAC_IDS.slice(),
      hasFac: !!A.SHELTER_FAC.storage,
      cost: A.SHELTER_FAC.storage && A.SHELTER_FAC.storage.cost,
      lv0: A.stashDims(),
      base: A.stashBaseDims(),
      rows0: A.meta.inv.stash.rows, cols0: A.meta.inv.stash.cols,
      pt: A.SH_POINTS.some(p => p.id === 'fac:storage'),
      shelf: A.SH_PROPS.some(p => p.t === 'shelf' && p.solid)
    };
  });
  t.ok(data.ids.length === 6 && data.ids.includes('storage') && data.hasFac, '设施表里新增「仓库」（六设施）', data.ids);
  t.ok(data.lv0.cols === 14 && data.lv0.rows === 12 && data.rows0 === 12 && data.cols0 === 14, '默认仓库 14×12（168 格）', data.lv0);
  t.ok(data.cost && data.cost.wood > 0 && data.cost.scrap > 0 && data.cost.parts > 0 && data.cost.tape > 0, '升级要木料+废金属+零件+胶带（成本 ' + JSON.stringify(data.cost) + '）', data.cost);
  t.ok(data.pt && data.shelf, '入口大厅里有可交互点 + 一个实心货架当仓库', data);

  // --- 2. 场景 ---
  await js(() => { __ASH.showShelter(); });
  await sleep(400);
  const hud = await js(() => ({
    mode: __ASH.mode,
    chips: [...document.querySelectorAll('#shChips .sh-chip')].map(e => e.textContent.trim()),
    hasShelterStorage: !!document.querySelector('#shelterHud')
  }));
  t.ok(hud.mode === 'shelter' && hud.hasShelterStorage, '打开避难所（mode=shelter）', hud.mode);
  t.ok(hud.chips.length === 7 && hud.chips.some(c => c.includes('仓库') && c.includes('Lv0')), '顶部 7 个设施条，含「仓库 Lv0」', hud.chips);

  await js(() => { __ASH.shSetPos(500, 286); });
  await sleep(300);
  const near = await js(() => ({ txt: (document.querySelector('#shPromptText') || {}).textContent || '', near: __ASH.shState.near && __ASH.shState.near.id }));
  t.ok(near.near === 'fac:storage' && near.txt.includes('仓库'), '走到入口大厅货架旁 → 提示「查看 仓库」', near);

  await js(() => { __ASH.shInteract(); });
  await sleep(300);
  const panel0 = await js(() => document.querySelector('#shPanel').textContent.replace(/\s+/g, ' '));
  t.ok(panel0.includes('仓库') && panel0.includes('14×12') && panel0.includes('14×16'), '面板写清两档：Lv0 14×12 → Lv1 14×16', panel0.slice(0, 160));
  t.ok(panel0.includes('Lv0') && panel0.includes('升级'), '面板显示当前 Lv0 与升级按钮', panel0.slice(0, 100));

  // --- 3. 材料不足被拒 ---
  const deny = await js(() => { const ok = __ASH.shUpgrade('storage'); return { ok, lv: __ASH.meta.shelter.fac.storage, rows: __ASH.meta.inv.stash.rows, msg: (document.querySelector('#shMsg') || {}).textContent || '', toast: __ASH.meta.inv.stash.rows }; });
  await sleep(200);
  const msg0 = await js(() => (document.querySelector('#shMsg') || {}).textContent || '');
  t.ok(deny.ok === false && deny.lv === 0 && deny.rows === 12, '材料不够 → 升级被拒、仓库还是 14×12', deny);
  t.ok(msg0.includes('材料不够') || msg0.includes('还差'), '给出「材料不够 / 还差」提示', msg0);

  // --- 4. 给够材料升级 ---
  const up = await js(() => {
    const A = __ASH;
    for (const [m, n] of Object.entries(A.SHELTER_FAC.storage.cost)) A.stashAddItem(m, n);
    const ok = A.shUpgrade('storage');
    const st = A.meta.inv.stash;
    return { ok, lv: A.meta.shelter.fac.storage, dims: A.stashDims(), cols: st.cols, rows: st.rows, msg: (document.querySelector('#shMsg') || {}).textContent || '' };
  });
  await sleep(300);
  t.ok(up.ok === true && up.lv === 1, '材料齐了 → 仓库升到 Lv1', up);
  t.ok(up.cols === 14 && up.rows === 16 && up.dims.rows === 16, '仓库扩到 14×16（224 格）', up);
  const panel1 = await js(() => document.querySelector('#shPanel').textContent.replace(/\s+/g, ' '));
  t.ok(panel1.includes('Lv1') && (panel1.includes('已升到 Lv1') || panel1.includes('已经是最高级')), '面板刷新为 Lv1 / 满级', panel1.slice(0, 140));

  // --- 5. 扩容后确实能多装 ---
  const cap = await js(() => {
    const A = __ASH, st = A.meta.inv.stash;
    const used = () => st.items.reduce((s, it) => s + (A.ITEMS[it.id].w * A.ITEMS[it.id].h), 0);
    const before = used();
    const free = st.cols * st.rows - before;
    const got = A.stashAddItem('scrap', free);            // 正好塞满
    const full = used();
    const extra = A.stashAddItem('scrap', 50);            // 满了以后再塞 → 一个也放不进
    return { before, free, got, full, extra, rows: st.rows, cols: st.cols, cap: st.cols * st.rows };
  });
  t.ok(cap.got === cap.free && cap.full === cap.cap && cap.rows === 16, '扩容后的 224 格全部可用（正好塞满 ' + cap.cap + ' 格）', cap);
  t.ok(cap.extra === 0 && cap.rows === 16 && cap.cols === 14, '塞满后再放不会偷偷加行、也不会溢出', cap);

  // --- 6. 持久化 ---
  await js(() => { __ASH.saveMeta(); });
  await page.reload({ waitUntil: 'load' }); await sleep(800);
  const afterReload = await js(() => ({ lv: __ASH.meta.shelter.fac.storage, dims: __ASH.stashDims(), cols: __ASH.meta.inv.stash.cols, rows: __ASH.meta.inv.stash.rows }));
  t.ok(afterReload.lv === 1 && afterReload.rows === 16 && afterReload.cols === 14, '刷新页面后仓库仍是 14×16', afterReload);

  // --- 7. 旧档：storage 已升但 rows 还是 12 → 开档抬到 16 ---
  await js(() => { const A = __ASH; A.meta.shelter.fac.storage = 1; A.meta.inv.stash.rows = 12; A.saveMeta(); });
  await page.reload({ waitUntil: 'load' }); await sleep(800);
  const migrated = await js(() => ({ rows: __ASH.meta.inv.stash.rows, cols: __ASH.meta.inv.stash.cols, dims: __ASH.stashDims() }));
  t.ok(migrated.rows === 16 && migrated.cols === 14 && migrated.dims.rows === 16, '旧档（storage=1 但 rows=12）开档后自动抬到 14×16', migrated);

  // 旧档：storage=0 → 不应被抬
  await js(() => { const A = __ASH; A.meta.shelter.fac.storage = 0; A.meta.inv.stash.rows = 12; A.saveMeta(); });
  await page.reload({ waitUntil: 'load' }); await sleep(800);
  const old0 = await js(() => ({ rows: __ASH.meta.inv.stash.rows, lv: __ASH.meta.shelter.fac.storage }));
  t.ok(old0.rows === 12 && old0.lv === 0, '没升过仓库的旧档保持 14×12', old0);

  // --- 8. 角色页仓库网格 224 格 ---
  await js(() => { __ASH.meta.shelter.fac.storage = 1; __ASH.syncStashDims(); __ASH.saveMeta(); __ASH.showCharScreen(); });
  await sleep(500);
  const charGrid = await js(() => {
    const g = document.querySelector('#chStashGrid');
    return { cells: g.querySelectorAll('.bag-cell').length, cols: (g.style.gridTemplateColumns.match(/repeat/g) || []).length, tc: g.style.gridTemplateColumns, w: g.getBoundingClientRect().width };
  });
  t.ok(charGrid.cells === 224, '角色页仓库渲染 224 个格子（14×16）', charGrid);
  t.ok(/repeat\(14,/.test(charGrid.tc), '角色页仓库网格列数 = 14', charGrid.tc);

  await page.screenshot({ path: path.join(SHOTS, 'shelter_storage_char.png') });

  // --- 9. 避难所画面截图 + 手机视口 ---
  await js(() => { __ASH.showShelter(); __ASH.shSetPos(500, 286); __ASH.shInteract(); });
  await sleep(500);
  await page.screenshot({ path: path.join(SHOTS, 'shelter_storage_panel.png') });

  const m = await open(browser, { w: 844, h: 390, dpr: 2, touch: true, mobile: true, fresh: false });
  await m.evaluate(() => { document.body.classList.add('touch'); __ASH.meta.tutDone = true; __ASH.showShelter(); __ASH.shSetPos(500, 286); __ASH.shInteract(); });
  await sleep(500);
  const mob = await m.evaluate(() => {
    const p = document.querySelector('#shPanel').getBoundingClientRect();
    const wrap = document.querySelector('#shPanelWrap').getBoundingClientRect();
    return { pw: Math.round(p.width), ph: Math.round(p.height), vw: innerWidth, vh: innerHeight, ox: document.documentElement.scrollWidth - innerWidth, inside: p.right <= innerWidth + 1 && p.left >= -1 && p.bottom <= innerHeight + 1 };
  });
  t.ok(mob.ox <= 0 && mob.inside, '手机 844×390：仓库面板整个在屏幕内、无横向滚动', mob);
  await m.screenshot({ path: path.join(SHOTS, 'shelter_storage_mobile.png') });

  await t.end([page, m]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
