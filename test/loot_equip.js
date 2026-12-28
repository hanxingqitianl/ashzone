// v4.3 现行规则 · 破产时直接穿尸体装备：容器里点「装备」不经过背包 / 装不下时自动穿上 / 换下的旧装备不丢
const { launch, open, T, sleep } = require('./_cur');
const path = require('path');
(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser);
  const g = (f, arg) => page.evaluate(f, arg);
  const SHOTS = path.join(__dirname, '..', 'shots');

  // 破产：只留一把手枪，弹挂 / 背包 / 护甲全空，仓库也空
  const broke = async (pg) => {
    await pg.evaluate(() => {
      __ASH.meta.tutDone = true;
      const e = __ASH.meta.inv.equip;
      for (const k in e) e[k] = null;
      e.sidearm = { id: 'pistol', count: 1 };
      __ASH.meta.inv.stash.items = [];
      __ASH.meta.inv.stash.rows = 8;
      __ASH.saveMeta();
      __ASH.startRaid();
    });
    await sleep(700);
  };
  const makeCorpse = async (items, known) => {
    await g(({ items, known }) => {
      const p = __ASH.player();
      const c = { kind: 'corpse', name: '拾荒者 的尸体', x: p.x, y: p.y, sortY: p.y, items: items.map(it => known ? { id: it.id, count: it.count, known: true } : { id: it.id, count: it.count }) };
      __ASH.raid.containers.push(c); window.__c = c; __ASH.openLoot(c);
    }, { items, known });
    await sleep(160);
  };
  const clickEq = (id) => page.evaluate((id) => {
    const i = window.__c.items.findIndex(x => x.id === id);
    const b = document.querySelector('#lootItems .li-eq[data-eq="' + i + '"]');
    if (!b) return false;
    b.click(); return true;
  }, id);
  const clickItem = (id) => page.evaluate((id) => {
    const i = window.__c.items.findIndex(x => x.id === id);
    const b = document.querySelector('#lootItems .litem[data-ci="' + i + '"]');
    if (!b) return false;
    b.click(); return true;
  }, id);
  const snap = () => g(() => {
    const p = __ASH.player();
    return {
      wpn: p.weapons.map(w => w ? w.def.id : null), active: p.active,
      rig: p.gear.rigId, bp: p.gear.bpId, armor: p.gear.armorId, helmet: p.gear.helmetId,
      armorMax: p.armorMax, armorNow: Math.round(p.armor), absorb: p.absorb,
      rigGrid: p.rig ? p.rig.cols + 'x' + p.rig.rows : null, bpGrid: p.bp ? p.bp.cols + 'x' + p.bp.rows : null,
      carried: __ASH.carrAll(p).map(i => i.id),
      corpse: window.__c ? window.__c.items.map(i => i.id) : null,
    };
  });

  // ── 1) 破产开局：只有一把手枪，口袋 4 个单格 ──
  await broke(page);
  let r = await snap();
  t.ok(r.rig === null && r.bp === null && r.armor === null && r.wpn[2] === 'pistol' && r.wpn[0] === null, '破产开局：只有一把手枪，没有弹挂 / 背包 / 护甲', r);
  r = await g(() => { const p = __ASH.player(); return { cols: p.pockets.cols, rows: p.pockets.rows, single: !!p.pockets.single }; });
  t.ok(r.cols === 4 && r.rows === 1 && r.single, '口袋 4×1 且只收 1×1（2×1 的枪、2×2 的护甲都塞不进去）', r);

  // ── 2) 一具拾荒者尸体：枪 / 护甲 / 弹挂 / 背包 / 头盔 / 子弹 ──
  await makeCorpse([{ id: 'aks74u', count: 1 }, { id: 'jacket', count: 1 }, { id: 'rig1', count: 1 }, { id: 'bp1', count: 1 }, { id: 'helmet', count: 1 }, { id: 'ammo545', count: 30 }], false);
  r = await g(() => ({ mode: __ASH.mode, n: window.__c.items.length, unk: document.querySelectorAll('#lootItems .litem.unknown').length, eq: document.querySelectorAll('#lootItems .li-eq').length }));
  t.ok(r.mode === 'loot' && r.unk === 6 && r.eq === 0, '尸体里的东西先是虚影，未揭示的条目不出现「装备」按钮', r);

  // 虚影时直接调 equipFromContainer → 拒绝
  r = await g(() => ({ ok: __ASH.equipFromContainer(0), mode: __ASH.mode }));
  r = await snap();
  t.ok(r.wpn[0] === null && r.corpse.length === 6, '没搜出来不能直接穿（东西还在尸体里）', r);

  // 全部揭示（正常游戏里是逐件读条 1.2s；这里直接标 known 后重绘）
  await g(() => { window.__c.items.forEach(i => i.known = true); __ASH.renderLootUI(); });
  r = await g(() => ({ eq: document.querySelectorAll('#lootItems .li-eq').length, li: document.querySelectorAll('#lootItems .litem').length, names: Array.from(document.querySelectorAll('#lootItems .li-eq')).map(b => b.closest('.litem').querySelector('.li-name').textContent) }));
  t.ok(r.eq === 5 && r.li === 6, '揭示后：5 件装备（枪/护甲/弹挂/背包/头盔）各带一个「装备」按钮，子弹没有', r);

  // ── 3) 点「装备」直接穿上：枪 ──
  await clickEq('aks74u'); await sleep(120);
  r = await snap();
  t.ok(r.wpn[0] === 'aks74u' && r.wpn[2] === 'pistol' && !r.corpse.includes('aks74u'), '点「装备」：AKS-74U 直接进主武器 1（没经过口袋，手枪留在副武器）', r);
  t.ok(!r.carried.includes('aks74u'), '枪没有再塞一份进背包（从尸体直接到手上）', r.carried);

  // ── 4) 弹挂 / 背包 / 护甲 / 头盔 ──
  await clickEq('rig1'); await sleep(120);
  r = await snap();
  t.ok(r.rig === 'rig1' && r.rigGrid === '3x2' && !r.corpse.includes('rig1'), '点「装备」：帆布弹挂上身，弹挂空间 3×2 立刻可用', r);
  await clickEq('bp1'); await sleep(120);
  r = await snap();
  t.ok(r.bp === 'bp1' && r.bpGrid === '3x3', '点「装备」：帆布背包上身，背包空间 3×3 立刻可用', r);
  await clickEq('jacket'); await sleep(120);
  r = await snap();
  t.ok(r.armor === 'jacket' && r.armorMax === 50 && r.armorNow === 50, '点「装备」：旧夹克上身，护甲 50', r);
  await clickEq('helmet'); await sleep(120);
  r = await snap();
  t.ok(r.helmet === 'helmet' && r.armorMax === 75, '点「装备」：旧钢盔上身，护甲上限 +25 → 75', r);
  r = await g(() => ({ eq: document.querySelectorAll('#lootItems .li-eq').length, li: document.querySelectorAll('#lootItems .litem').length }));
  t.ok(r.eq === 0 && r.li === 1, '五件装备都穿走后，尸体里只剩那堆子弹（没有可「装备」的条目了）', r);

  // 子弹现在能正常拿（口袋就收得下 1×1）
  await clickItem('ammo545'); await sleep(150);
  r = await snap();
  t.ok(!r.corpse.includes('ammo545') && r.carried.includes('ammo545'), '剩下的子弹点条目照常拿进随身空间', r);

  // ── 5) 背包真的装不下时，点条目自动改成装备（不用先点「装备」）──
  await g(() => __ASH.closeLoot()); await sleep(120);
  await broke(page);
  await g(() => { const p = __ASH.player(); for (let i = 0; i < 4; i++) p.pockets.items.push({ uid: 990001 + i, id: 'bandage', count: 1, col: i, row: 0 }); });
  await makeCorpse([{ id: 'kevlar', count: 1 }, { id: 'rifle', count: 1 }], true);
  r = await g(() => { const p = __ASH.player(); return { cap: __ASH.carryCap(p), used: __ASH.carryUsed(p), add: __ASH.bagAdd(p, 'kevlar', 1) }; });
  t.ok(r.cap === 4 && r.used === 4 && r.add === 0, '口袋塞满 4 个绷带后，护甲确实塞不进背包（bagAdd 返回 0）', r);
  await clickItem('kevlar'); await sleep(160);
  r = await snap();
  t.ok(r.armor === 'kevlar' && r.armorMax === 90 && !r.corpse.includes('kevlar'), '装不下时点条目 → 自动改成直接装备（防弹衣上身，护甲 90）', r);
  await clickItem('rifle'); await sleep(160);
  r = await snap();
  t.ok(r.wpn[0] === 'rifle' && !r.corpse.includes('rifle'), '同样：装不下时点条目 → AK-74N 自动装备', r);

  // ── 6) 换下来的旧装备：能塞进背包就塞，塞不下就留在容器里，不会凭空消失 ──
  await g(() => __ASH.closeLoot()); await sleep(100);
  await g(() => {
    __ASH.meta.tutDone = true;
    const e = __ASH.meta.inv.equip; for (const k in e) e[k] = null;
    e.weapon1 = { id: 'aks74u', count: 1 }; e.sidearm = { id: 'pistol', count: 1 }; e.armor = { id: 'jacket', count: 1 };
    e.rig = { id: 'rig1', count: 1 }; e.bp = { id: 'bp1', count: 1 };
    __ASH.saveMeta(); __ASH.startRaid();
  });
  await sleep(700);
  r = await snap();
  t.ok(r.wpn[0] === 'aks74u' && r.wpn[2] === 'pistol' && r.rig === 'rig1' && r.bp === 'bp1', '换装场景：身上已有 AKS-74U / 手枪 / 夹克 / 弹挂 / 背包', r);
  await makeCorpse([{ id: 'akm', count: 1 }, { id: 'sks', count: 1 }, { id: 'rig2', count: 1 }, { id: 'helmet', count: 1 }], true);
  await clickEq('akm'); await sleep(150);
  r = await snap();
  t.ok(r.wpn[0] === 'aks74u' && r.wpn[1] === 'akm', '两把主武器槽：AKS-74U 在 1 号位时，AKM 自动去空着的 2 号位', r);
  await clickEq('sks'); await sleep(150);
  r = await snap();
  t.ok(r.wpn[0] === 'sks' && r.wpn[1] === 'akm' && r.carried.includes('aks74u'), '两个主武器槽都满后：SKS 顶下当前武器，换下来的 AKS-74U 塞进背包', r);
  await clickEq('rig2'); await sleep(150);
  r = await snap();
  t.ok(r.rig === 'rig2' && r.rigGrid === '4x2' && r.carried.includes('rig1'), '换弹挂：旧的帆布弹挂（空的，2×1）放进背包，新版 4×2 生效', r);
  await clickEq('helmet'); await sleep(150);
  r = await snap();
  t.ok(r.helmet === 'helmet' && r.armorMax === 50 + 25, '空头盔槽直接戴上旧钢盔（护甲 50+25）', r);

  // 旧弹挂里还有东西 → 拒绝换（不会把里面的东西弄丢）
  await g(() => { const p = __ASH.player(); p.rig.items.push({ uid: 990101, id: 'bandage', count: 1, col: 0, row: 0 }); });
  await g(() => {
    const p = __ASH.player();
    const c = { kind: 'corpse', name: '掠夺者 的尸体', x: p.x, y: p.y, sortY: p.y, items: [{ id: 'rig1', count: 1, known: true }, { id: 'kevlar', count: 1, known: true }] };
    __ASH.raid.containers.push(c); window.__c = c; __ASH.closeLoot(); __ASH.openLoot(c);
  });
  await sleep(140);
  r = await g(() => ({ ok: __ASH.equipFromContainer(0) }));
  r = await snap();
  t.ok(r.rig === 'rig2' && r.corpse.includes('rig1') && r.carried.includes('bandage'), '旧弹挂里还有 1 件东西时拒绝更换（弹挂不变，绷带和旧弹挂都在）', r);
  await clickEq('kevlar'); await sleep(150);
  r = await snap();
  t.ok(r.armor === 'kevlar' && r.carried.includes('jacket') && r.corpse.includes('rig1'), '换护甲：旧夹克进背包（或回容器），防弹衣上身、护甲 90+25', r);

  // ── 6b) 背包塞不下、手上已经有两把主武器：点条目不会偷偷顶掉自己的枪，只有点「装备」才会换 ──
  await g(() => __ASH.closeLoot()); await sleep(100);
  await g(() => {
    __ASH.meta.tutDone = true;
    const e = __ASH.meta.inv.equip; for (const k in e) e[k] = null;
    e.weapon1 = { id: 'rifle', count: 1 }; e.weapon2 = { id: 'sks', count: 1 }; e.sidearm = { id: 'pistol', count: 1 };
    __ASH.saveMeta(); __ASH.startRaid();
  });
  await sleep(700);
  await g(() => { const p = __ASH.player(); for (let i = 0; i < 4; i++) p.pockets.items.push({ uid: 990201 + i, id: 'bandage', count: 1, col: i, row: 0 }); });
  await makeCorpse([{ id: 'akm', count: 1 }], true);
  await clickItem('akm'); await sleep(180);
  r = await snap();
  t.ok(r.wpn[0] === 'rifle' && r.wpn[1] === 'sks' && r.corpse.includes('akm'), '两个主武器槽都满 + 口袋塞满：点条目只提示空间已满，不会偷偷把 AK-74N / SKS 换掉', r);
  r = await g(() => Array.from(document.querySelectorAll('.toast')).map(t => t.textContent).filter(x => x.includes('空间')));
  t.ok(r.some(x => x.indexOf('随身空间已满') >= 0), '这时给的是「随身空间已满」提示', r);
  await clickEq('akm'); await sleep(180);
  r = await snap();
  t.ok(r.wpn[0] === 'akm' && r.wpn[1] === 'sks' && r.corpse.includes('rifle'), '点「装备」才会顶下当前的 AK-74N，换下来的枪留在容器里（口袋塞满放不下背包）', r);

  // ── 7) 「全部拿取」：装不下的大件直接穿上，不会卡住 ──
  await g(() => __ASH.closeLoot()); await sleep(100);
  await broke(page);
  await makeCorpse([{ id: 'sks', count: 1 }, { id: 'bp2', count: 1 }, { id: 'medkit', count: 1 }, { id: 'ammo762', count: 20 }], true);
  await g(() => __ASH.takeAllItems());
  await sleep(900);
  r = await snap();
  t.ok(r.wpn[0] === 'sks' && r.bp === 'bp2' && !r.corpse.includes('sks') && !r.corpse.includes('bp2'), '「全部拿取」：塞不下的 SKS 和登山包直接穿上，尸体里的东西都进了包/身上', r);
  t.ok(r.carried.includes('medkit') && r.carried.includes('ammo762'), '「全部拿取」：装得下的医疗包和子弹照常进背包', r.carried);

  // ── 8) 手机 844×390：标签不挤出屏幕，点「装备」能穿上 ──
  const mp = await open(browser, { w: 844, h: 390, dpr: 2, touch: true, mobile: true });
  await broke(mp);
  await mp.evaluate(() => {
    const p = __ASH.player();
    const c = { kind: 'corpse', name: '拾荒者 的尸体', x: p.x, y: p.y, sortY: p.y, items: [{ id: 'aks74u', count: 1, known: true }, { id: 'bp1', count: 1, known: true }, { id: 'ammo545', count: 30, known: true }] };
    __ASH.raid.containers.push(c); window.__c = c; __ASH.openLoot(c);
  });
  await sleep(200);
  r = await mp.evaluate(() => {
    const li = document.querySelector('#lootItems .litem'), eq = document.querySelector('#lootItems .li-eq');
    const lr = li.getBoundingClientRect(), er = eq.getBoundingClientRect();
    return { eq: document.querySelectorAll('#lootItems .li-eq').length, inside: er.right <= lr.right + 1 && er.right <= window.innerWidth, w: Math.round(er.width), h: Math.round(er.height) };
  });
  t.ok(r.eq === 2 && r.inside && r.w >= 28 && r.h >= 18, '手机视口：「装备」按钮在条目内、没挤出屏幕、大小可点', r);
  await mp.evaluate(() => { const b = document.querySelector('#lootItems .li-eq'); b.click(); });
  await sleep(180);
  r = await mp.evaluate(() => ({ wpn: __ASH.player().weapons.map(w => w ? w.def.id : null), armorMax: __ASH.player().armorMax, n: window.__c.items.length, shot: 1 }));
  t.ok(r.wpn[0] === 'aks74u' && r.n === 2, '手机视口：点「装备」→ AKS-74U 直接上身', r);
  await mp.screenshot({ path: path.join(SHOTS, 'shelter_loot_equip_mobile.png') });
  await mp.evaluate(() => __ASH.closeLoot()); await sleep(120);
  await mp.screenshot({ path: path.join(SHOTS, 'loot_equip_mobile_hud.png') });
  await t.end([page, mp]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
