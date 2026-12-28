// v4.3 现行规则 · 枪械：16 把武器（含军工铲）的数据/口径/图标、买枪入库、出击开火节奏、按 R 换弹
const { launch, open, T, sleep } = require('./_cur');
(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser);
  const g = f => page.evaluate(f);
  let r = await g(() => ({ ids: Object.keys(__ASH.WEAPONS), n: Object.keys(__ASH.WEAPONS).length, ammo: Object.keys(__ASH.AMMO), icons: Object.keys(__ASH.WEAPONS).filter(k => String(__ASH.ICON[__ASH.WEAPONS[k].item] || '').indexOf('data:image') === 0).length, cats: [...new Set(Object.values(__ASH.WEAPONS).map(w => w.cat))] }));
  t.ok(r.n === 16, '16 把武器（13 枪 + 手枪 + 砍刀 + 军工铲）', r.ids);
  t.ok(r.ammo.sort().join(',') === '12g,545,556,762x39,762x54r,9x18,9x19', '7 种口径', r.ammo);
  t.ok(r.icons === 16, '16 把武器都有像素图标（dataURL）', r.icons);
  t.ok(['pistol', 'smg', 'rifle', 'dmr', 'sniper', 'shotgun', 'melee'].every(c => r.cats.includes(c)), '武器类别：手枪/冲锋枪/步枪/精确射手/狙击/霰弹/近战', r.cats);
  r = await g(() => { const bad = []; for (const k in __ASH.WEAPONS) { const w = __ASH.WEAPONS[k]; if (w.ammo && !__ASH.AMMO[w.ammo]) bad.push(k); if (w.mag <= 0 && w.cat !== 'melee') bad.push(k + ':mag'); if (!(w.rate > 0)) bad.push(k + ':rate'); } return bad; });
  t.ok(r.length === 0, '每把枪都有口径、弹匣与射速数据', r);
  r = await g(() => { const m = __ASH.traderDef('mechanic'); const i = m.stock.findIndex(e => e.id === 'aks74u'); return { i, lvl: m.stock[i].lvl, price: m.stock[i].price, qty: m.stock[i].qty }; });
  t.ok(r.i >= 0 && r.lvl === 1 && r.price === 2500, '机械师 Lv1 就卖 AKS-74U（2500）', r);
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.meta.money = 4000; __ASH.saveMeta(); __ASH.showCharScreen(); __ASH.showTradeScreen('mechanic'); }); await sleep(400);
  r = await g(() => { const m = 0 - 0; const i = __ASH.traderDef('mechanic').stock.findIndex(e => e.id === 'aks74u'); const m0 = __ASH.meta.money; __ASH.buyStock('mechanic', i); return { spent: m0 - __ASH.meta.money, got: __ASH.stashCount('aks74u') }; });
  t.ok(r.spent === 2500 && r.got === 1, '买 1 把 AKS-74U：扣 2500，仓库 +1', r);
  await g(() => { __ASH.stashAddItem('ammo545', 60); __ASH.stashAddItem('ammo545', 60); __ASH.showCharScreen(); }); await sleep(350);
  r = await g(() => { const it = __ASH.meta.inv.stash.items.find(i => i.id === 'aks74u'); __ASH.equipUid(it.uid, 'weapon1'); __ASH.bindAdd('ammo545'); const e = __ASH.meta.inv.equip; return { w1: e.weapon1 ? e.weapon1.id : null, bind: JSON.stringify(__ASH.meta.bind) }; });
  t.ok(r.w1 === 'aks74u', 'AKS-74U 装进 1 号主武器位', r);
  await g(() => { __ASH.deployRaid(); }); await sleep(800);
  r = await g(() => { const p = __ASH.player(); return { active: p.active, w: p.weapons.map(w => w ? w.def.id : null), mag: p.weapons[0] ? p.weapons[0].mag : -1, res: __ASH.ammoReserve(p, '545') }; });
  t.ok(r.w[0] === 'aks74u' && r.mag === 30, '开局主武器位就是 AKS-74U（满弹匣 30）', r);
  t.ok(r.res === 60, '绑定的 5.45 弹被带进对局（每格绑定带 60 发，备弹 = 60）', r.res);
  if (r.active !== 0) { await page.keyboard.press('Digit1'); await sleep(200); }
  r = await g(() => ({ active: __ASH.player().active }));
  t.ok(r.active === 0, '1 号位切到 AKS-74U', r.active);
  await page.mouse.move(1100, 420); await sleep(150);
  const mag0 = await g(() => __ASH.player().weapons[0].mag);
  await page.mouse.down();
  await g(() => { for (let i = 0; i < 20; i++) __ASH.update(0.05); }); // 推进 1.0s 模拟时间（headless 下 rAF 会被节流，不能按墙钟算）
  await page.mouse.up(); await sleep(150);
  r = await g(() => { const w = __ASH.player().weapons[0]; return { mag: w.mag, rate: w.def.rate, defMag: w.def.mag }; });
  const n = mag0 - r.mag;
  t.ok(r.rate === 0.1 && r.defMag === 30, 'AKS-74U：射速 0.1s/发、弹匣 30', { rate: r.rate, mag: r.defMag });
  t.ok(n >= 9 && n <= 12, '按住左键（模拟 1.0 秒）→ 约 10 发', { n, mag: r.mag });
  t.ok(r.mag === 30 - n, '弹匣余量 = 30 − 射出数', { mag: r.mag, n });
  const preMag = r.mag;
  await page.keyboard.press('KeyR');
  let rl = null;
  for (let i = 0; i < 60; i++) { await sleep(250); rl = await g(() => { const p = __ASH.player(); const w = p.weapons[0]; return { mag: w.mag, reload: w.reload, res: __ASH.ammoReserve(p, '545') }; }); if (rl.mag === 30) break; }
  t.ok(rl && rl.mag === 30, '按 R 换弹后弹匣补满 30', rl);
  t.ok(rl && rl.res === 60 - (30 - preMag), '换弹消耗备弹（消耗 ' + (30 - preMag) + ' 发）', { res: rl && rl.res, preMag });
  r = await g(() => { const w = __ASH.WEAPONS.shotgun; const a = __ASH.AMMO['12g']; return { mag: w.mag, pellets: a.pellets, name: w.name }; });
  t.ok(r.mag === 2 && r.pellets === 8, 'MP-43-1C 双管：弹匣 2，12/70 鹿弹 8 弹丸', r);
  await t.end([page]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
