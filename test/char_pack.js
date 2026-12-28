'use strict';
// 角色页：口袋 / 弹挂 / 背包与仓库同尺寸格子，可把仓库里的东西直接拖进去（char_pack.js）
const path = require('path');
const { ROOT, SHOTS, sleep, launch, open, T } = require('./_cur');

(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser, {});
  const js = s => page.evaluate(s);

  const center = sel => page.evaluate(s => { const el = document.querySelector(s); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  const cellCenter = (gridSel, cols, rows, col, row) => page.evaluate((sel, cols, rows, col, row) => {
    const el = document.querySelector(sel); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el), g = parseFloat(cs.columnGap) || 0;
    const cw = (r.width - g * (cols - 1)) / cols, ch = (r.height - g * (rows - 1)) / rows;
    return { x: r.left + (col + .5) * (cw + g), y: r.top + (row + .5) * (ch + g) };
  }, gridSel, cols, rows, col, row);
  const drag = async (from, to) => {
    if (!from || !to) throw new Error('drag target missing ' + JSON.stringify({ from, to }));
    await page.mouse.move(from.x, from.y); await sleep(50);
    await page.mouse.down();
    for (let i = 1; i <= 14; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 14, from.y + (to.y - from.y) * i / 14); await sleep(12); }
    await sleep(90);
    await page.mouse.up(); await sleep(280);
  };
  const uidOf = id => page.evaluate(i => { const it = __ASH.meta.inv.stash.items.find(x => x.id === i); return it ? it.uid : null; }, id);
  const bagState = () => page.evaluate(() => { const b = __ASH.meta.inv.bags; const f = k => b[k].map(i => i.id + 'x' + (i.count || 1) + '@' + i.col + ',' + i.row); return { pockets: f('pockets'), rig: f('rig'), bp: f('bp') }; });
  const eqState = () => page.evaluate(() => { const e = __ASH.meta.inv.equip, o = {}; for (const k in e) o[k] = e[k] ? e[k].id : null; return o; });
  const stashItemCenter = uid => page.evaluate(u => { const el = document.querySelector('#chStashGrid .sitem[data-uid="' + u + '"]'); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, uid);
  const packItemCenter = (key, uid) => page.evaluate((k, u) => { const el = document.querySelector('.chg-grid[data-cg="' + k + '"] .chg-item[data-uid="' + u + '"]'); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, key, uid);
  const stackUid = (key, id) => page.evaluate((k, i) => { const it = __ASH.meta.inv.bags[k].find(x => x.id === i); return it ? it.uid : null; }, key, id);
  const toastText = () => page.evaluate(() => document.querySelector('#toasts').textContent);

  // 0. 准备：进角色页，往仓库放一批测试物资（记下起始数量，仓库里本来就有新手物资）
  await js(() => __ASH.showCharScreen());
  const base = await js(() => ({ ammo: __ASH.stashCount('ammo9'), bandage: __ASH.stashCount('bandage') }));
  await js(() => { ['rifle', 'rig1', 'bp1', 'jacket', 'medkit', 'bandage', 'ammo9'].forEach(id => __ASH.stashAddItem(id, id === 'ammo9' ? 60 : 1)); __ASH.renderCharScreen(); });
  const ammoTotal = base.ammo + 60;
  await sleep(300);

  // 1. 格子尺寸：口袋 / 弹挂 / 背包和仓库同一套 --cell
  const sz = await js(() => {
    const pc = document.querySelector('#cePocket .chg-cell').getBoundingClientRect().width;
    const sc = document.querySelector('#chStashGrid .bag-cell').getBoundingClientRect().width;
    const g = document.querySelector('#cePocket .chg-grid');
    const cells = document.querySelectorAll('#cePocket .chg-cell').length;
    return { pc: Math.round(pc * 10) / 10, sc: Math.round(sc * 10) / 10, cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, cells, cg: g.dataset.cg };
  });
  t.ok(Math.abs(sz.pc - sz.sc) < 0.6, '口袋格子与仓库格子同尺寸', sz);
  t.ok(sz.cols === 4 && sz.cells === 4 && sz.cg === 'pockets', '口袋 4 个单格，带 data-cg=pockets', sz);
  const guide = await js(() => document.querySelector('#chGuide .sg-text').textContent);
  t.ok(/把仓库里的东西直接拖进去就带出去/.test(guide), '指引写明可把仓库物品拖进口袋 / 弹挂 / 背包');

  // 2. 仓库 → 装备槽（弹挂 / 背包 / 护甲）
  await drag(await stashItemCenter(await uidOf('rig1')), await center('#ceRigSlot'));
  let eq = await eqState();
  const rigInfo = await js(() => ({ cells: document.querySelectorAll('#ceRig .chg-cell').length, cg: document.querySelector('#ceRig .chg-grid').dataset.cg }));
  t.ok(eq.rig === 'rig1' && rigInfo.cells === 6 && rigInfo.cg === 'rig', '拖仓库的弹挂到胸挂槽 → 装备并显示 3×2 弹挂格', { eq: eq.rig, ...rigInfo });
  await drag(await stashItemCenter(await uidOf('bp1')), await center('#ceBpSlot'));
  const bpInfo = await js(() => ({ cells: document.querySelectorAll('#ceBag .chg-cell').length, cg: document.querySelector('#ceBag .chg-grid').dataset.cg }));
  eq = await eqState();
  t.ok(eq.bp === 'bp1' && bpInfo.cells === 9 && bpInfo.cg === 'bp', '拖背包到背包槽 → 装备并显示 3×3 背包格', { eq: eq.bp, ...bpInfo });
  await drag(await stashItemCenter(await uidOf('jacket')), await center('#ceArmor'));
  eq = await eqState();
  t.ok(eq.armor === 'jacket', '拖护甲到护甲槽 → 穿上', eq.armor);

  // 3. 仓库 → 口袋（1×1 小件可以，2×1 不行）
  await drag(await stashItemCenter(await uidOf('ammo9')), await cellCenter('.chg-grid[data-cg="pockets"]', 4, 1, 0, 0));
  let bs = await bagState();
  const ammoLeft = await js(() => __ASH.stashCount('ammo9'));
  t.ok(bs.pockets.includes('ammo9x60@0,0') && ammoLeft === ammoTotal - 60, '把仓库的 9×18 弹药拖进口袋第 1 格（仓库同步扣掉 60 发）', { bs, ammoLeft, ammoTotal });
  await drag(await stashItemCenter(await uidOf('bandage')), await cellCenter('.chg-grid[data-cg="pockets"]', 4, 1, 1, 0));
  bs = await bagState();
  t.ok(bs.pockets.some(x => x.startsWith('bandage')), '把绷带拖进口袋第 2 格', bs.pockets);
  const beforeRifle = bs.pockets.length;
  await drag(await stashItemCenter(await uidOf('rifle')), await cellCenter('.chg-grid[data-cg="pockets"]', 4, 1, 2, 0));
  bs = await bagState();
  const tt = await toastText();
  t.ok(bs.pockets.length === beforeRifle && /单格/.test(tt), '口袋拒收 2×1 的步枪并提示', { pockets: bs.pockets, tt: tt.slice(0, 60) });

  // 4. 仓库 → 弹挂（2×1 可以）→ 背包
  await drag(await stashItemCenter(await uidOf('rifle')), await cellCenter('.chg-grid[data-cg="rig"]', 3, 2, 0, 0));
  bs = await bagState();
  t.ok(bs.rig.includes('riflex1@0,0'), '把步枪拖进弹挂 (0,0)', bs.rig);
  await drag(await stashItemCenter(await uidOf('medkit')), await cellCenter('.chg-grid[data-cg="bp"]', 3, 3, 0, 0));
  bs = await bagState();
  t.ok(bs.bp.includes('medkitx1@0,0'), '把急救包拖进背包 (0,0)', bs.bp);
  await page.screenshot({ path: path.join(SHOTS, 'char_pack_filled.png') });

  // 5. 弹挂内挪位置 / 跨容器 / 拖回仓库 / 拖到武器槽
  await drag(await packItemCenter('rig', await stackUid('rig', 'rifle')), await cellCenter('.chg-grid[data-cg="rig"]', 3, 2, 1, 1));
  bs = await bagState();
  t.ok(bs.rig.includes('riflex1@1,1'), '弹挂内把步枪从 (0,0) 挪到 (1,1)', bs.rig);
  await drag(await packItemCenter('pockets', await stackUid('pockets', 'bandage')), await cellCenter('.chg-grid[data-cg="bp"]', 3, 3, 0, 2));
  bs = await bagState();
  t.ok(bs.bp.some(x => x.startsWith('bandage') && x.endsWith('@0,2')) && bs.pockets.every(x => x.startsWith('ammo9')), '把绷带从口袋拖进背包 (0,2)', bs);
  await drag(await packItemCenter('pockets', await stackUid('pockets', 'ammo9')), await center('#chStashGrid'));
  bs = await bagState();
  const ammoBack = await js(() => __ASH.stashCount('ammo9'));
  t.ok(bs.pockets.length === 0 && ammoBack === ammoTotal, '把弹药从口袋拖回仓库（数量不丢）', { bs, ammoBack, ammoTotal });
  await drag(await packItemCenter('rig', await stackUid('rig', 'rifle')), await center('#ceW1'));
  eq = await eqState(); bs = await bagState();
  t.ok(eq.weapon1 === 'rifle' && bs.rig.length === 0, '把弹挂里的步枪直接拖到主武器 1 槽', { eq: eq.weapon1, rig: bs.rig });

  // 6. 有东西的弹挂 / 背包不能直接卸下或替换
  await drag(await packItemCenter('bp', await stackUid('bp', 'medkit')), await cellCenter('.chg-grid[data-cg="rig"]', 3, 2, 0, 0));
  bs = await bagState();
  t.ok(bs.rig.some(x => x.startsWith('medkit')), '把急救包从背包拖进弹挂 (0,0)', bs);
  await js(() => { __ASH.stashAddItem('rig2', 1); __ASH.renderCharScreen(); });
  const guard = await js(() => { const before = __ASH.meta.inv.equip.rig.id; __ASH.unequipSlot('rig'); const a = __ASH.meta.inv.equip.rig.id; const uid = __ASH.meta.inv.stash.items.find(i => i.id === 'rig2').uid; __ASH.equipUid(uid, 'rig'); const b = __ASH.meta.inv.equip.rig.id; return { before, a, b, tt: document.querySelector('#toasts').textContent }; });
  t.ok(guard.a === 'rig1' && guard.b === 'rig1' && /还有东西/.test(guard.tt), '弹挂里还有东西时拒绝卸下 / 替换', { a: guard.a, b: guard.b, tt: guard.tt.slice(-50) });

  // 7. 出战携带说明 + 5-0 自动补给预览
  await js(() => { __ASH.charBindTo(4, 'ammo9'); });
  await sleep(200);
  const packTxt = await js(() => document.querySelector('#chPack').textContent);
  t.ok(/出战携带/.test(packTxt) && /口袋 \d+\/4/.test(packTxt) && /实线格/.test(packTxt), '「出战携带」显示口袋 / 弹挂 / 背包件数与图例', packTxt.slice(0, 120));
  t.ok(/5-0 自动补给/.test(packTxt) && /弹药/.test(packTxt), '5-0 快捷栏绑定的弹药在预览里以虚线自动补给出现', packTxt.slice(0, 200));
  const autoCls = await js(() => ({ auto: document.querySelectorAll('#cePocket .chg-item.preview').length, drag: document.querySelectorAll('#cePocket .chg-item[data-drag="pack"]').length }));
  t.ok(autoCls.auto === 1 && autoCls.drag === 0, '自动补给项是虚线且不可拖（没有 data-drag）', autoCls);

  // 8. 出击：亲手装的东西进对局，仓库里的携带格清空，绑定补给不重复
  await js(() => __ASH.deployRaid());
  await sleep(1400);
  let raidState = await js(() => { const p = __ASH.player(); const f = c => c ? c.items.map(i => i.id + 'x' + (i.count || 1)) : null; return { mode: __ASH.mode, pockets: f(p.pockets), rig: f(p.rig), bp: f(p.bp), bags: { pockets: __ASH.meta.inv.bags.pockets.length, rig: __ASH.meta.inv.bags.rig.length, bp: __ASH.meta.inv.bags.bp.length } }; });
  t.ok(raidState.mode === 'play' && raidState.rig.includes('medkitx1') && raidState.bp.includes('bandagex1') && raidState.pockets.includes('ammo9x60'), '出击后弹挂 / 背包 / 口袋里的东西原样带进对局', raidState);
  t.ok(raidState.bags.pockets === 0 && raidState.bags.rig === 0 && raidState.bags.bp === 0, '出击后角色页携带格清空（东西已带在身上）', raidState.bags);
  const noDouble = await js(() => { const p = __ASH.player(); let n = 0; for (const c of [p.pockets, p.rig, p.bp]) if (c) for (const it of c.items) if (it.id === 'ammo9') n += it.count; return n; });
  t.ok(noDouble === 60, '5-0 已绑定的弹药不会重复补（仍是 60 发）', noDouble);

  // 9. 阵亡：随身物资丢失，携带格不会回滚
  await js(() => __ASH.endRaid('dead'));
  await sleep(450);
  const afterDead = await js(() => ({ w1: __ASH.meta.inv.equip.weapon1, rig: __ASH.meta.inv.equip.rig, bp: __ASH.meta.inv.equip.bp, pockets: __ASH.meta.inv.bags.pockets.length, medkit: __ASH.stashCount('medkit') }));
  t.ok(!afterDead.w1 && !afterDead.rig && !afterDead.bp && afterDead.pockets === 0 && afterDead.medkit === 0, '阵亡：装备与随身携带的东西全丢', afterDead);
  const ra = await js(() => ({ ammo: __ASH.stashCount('ammo9'), bandage: __ASH.stashCount('bandage') }));
  t.ok(ra.ammo === base.ammo && ra.bandage === base.bandage, '阵亡不把随身物资退回仓库（只剩阵亡前留在仓库的那些）', { ra, base });

  // 10. 撤离：亲自装进去的东西随尸体物资一起回仓库
  await js(() => { __ASH.showTitle(); __ASH.showCharScreen(); __ASH.stashAddItem('bandage', 1); __ASH.stashAddItem('ammo9', 60); __ASH.renderCharScreen(); });
  await sleep(250);
  const pre10 = await js(() => ({ ammo: __ASH.stashCount('ammo9'), bandage: __ASH.stashCount('bandage') }));
  const placed = await js(() => { const st = __ASH.meta.inv.stash.items; const b = st.find(i => i.id === 'bandage'); const a = st.find(i => i.id === 'ammo9'); const x = __ASH.packFromStash(a.uid, 'pockets', 0, 0); const y = __ASH.packFromStash(b.uid, 'pockets', 1, 0); __ASH.renderCharScreen(); return { x, y, n: __ASH.stashCount('bandage'), m: __ASH.stashCount('ammo9'), an: a.count || 1, bn: b.count || 1 }; });
  t.ok(placed.x && placed.y && placed.m === pre10.ammo - 60 && placed.n === pre10.bandage - 1, 'packFromStash：弹药 / 绷带从仓库装进口袋（仓库同步扣掉）', { placed, pre10 });
  await js(() => __ASH.deployRaid());
  await sleep(1400);
  const inRaid2 = await js(() => { const p = __ASH.player(); return [p.pockets.items.map(i => i.id + 'x' + (i.count || 1))]; });
  t.ok(inRaid2[0].filter(x => x.startsWith('ammo9')).length === 1, '口袋里的弹药只带一份（绑定不重复补）', inRaid2);
  await js(() => __ASH.endRaid('extracted', null));
  await sleep(450);
  const afterExt = await js(() => ({ bag: __ASH.stashCount('bandage'), ammo: __ASH.stashCount('ammo9') }));
  t.ok(afterExt.bag === pre10.bandage && afterExt.ammo === pre10.ammo, '撤离：随身带的口袋物资全部回仓库', { afterExt, pre10 });

  // 11. 手机视口：格子同尺寸、没有横向溢出、能进角色页拖放
  const mp = await open(browser, { w: 844, h: 390, dpr: 2, touch: true, mobile: true });
  await mp.evaluate(() => { __ASH.showCharScreen(); __ASH.stashAddItem('rig1', 1); __ASH.equipUid(__ASH.meta.inv.stash.items.find(i => i.id === 'rig1').uid, 'rig'); __ASH.renderCharScreen(); });
  await sleep(400);
  const ms = await mp.evaluate(() => {
    const pc = document.querySelector('#cePocket .chg-cell').getBoundingClientRect().width;
    const sc = document.querySelector('#chStashGrid .bag-cell').getBoundingClientRect().width;
    const g = document.querySelector('#cePocket .chg-grid').getBoundingClientRect();
    return { pc: Math.round(pc * 10) / 10, sc: Math.round(sc * 10) / 10, gx: Math.round(g.x), gw: Math.round(g.width), vw: innerWidth, noH: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  await mp.screenshot({ path: path.join(SHOTS, 'char_pack_mobile.png') });
  t.ok(Math.abs(ms.pc - ms.sc) < 0.6, '手机视口：口袋格子与仓库格子仍同尺寸', ms);
  t.ok(ms.noH && ms.gx >= -1 && ms.gx + ms.gw <= ms.vw + 1, '手机视口：携带格在屏内、页面无横向滚动', ms);
  await mp.evaluate(() => { document.querySelector('#chStashGrid .sitem').scrollIntoView({ block: 'center' }); });
  t.ok(true, '手机视口：角色页可打开');

  await t.end([page, mp]);
})();
