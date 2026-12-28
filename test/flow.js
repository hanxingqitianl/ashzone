// v4.3 现行规则 · 主流程端到端：主界面 → 进入灰域直接开局 → 移动/开火 → 搜刮界面 → 撤离结算 → 角色页
const { launch, open, T, sleep } = require('./_cur');
(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser);
  const g = f => page.evaluate(f);
  let r = await g(() => ({ mode: __ASH.mode, title: !document.querySelector('#screenTitle').classList.contains('hidden'), start: document.querySelector('#btnStart').textContent.trim() }));
  t.ok(r.mode === 'title' && r.title, '打开直接进主界面（title）', r);
  t.ok(r.start.includes('进入灰域'), '主按钮文案「进入灰域」', r.start);
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });
  await page.click('#btnStart'); await sleep(800);
  r = await g(() => ({ mode: __ASH.mode, hasP: !!__ASH.player(), enemies: __ASH.enemies().length, titleHidden: document.querySelector('#screenTitle').classList.contains('hidden'), deployHidden: document.querySelector('#screenDeploy').classList.contains('hidden') }));
  t.ok(r.mode === 'play' && r.hasP, '点「进入灰域」直接开局（没有选择地点页）', r);
  t.ok(r.enemies > 0, '开局刷出敌人', r.enemies);
  r = await g(() => { const p = __ASH.player(); return { pk: (p.pockets.items || []).length, rig: p.rig ? p.rig.items.length : 0, bp: p.bp ? p.bp.items.length : 0, w: [!!p.weapons[0], !!p.weapons[1]] }; });
  t.ok(r.pk === 3 && r.rig === 1 && r.bp === 0, '不绑快捷栏就不额外带仓库补给（只带初始配装：口袋 3 件 + 弹挂 1 组弹药）', r);
  // 出生点随机：先挪到一块右侧空旷的位置，避免按住 D 顶墙（与 aim.js 同法）
  const spot = await g(() => {
    const solid = __ASH.world.solid;
    for (let ty = 6; ty < 78; ty++) for (let tx = 6; tx < 86; tx++) {
      let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 10; dx++) if (solid[(ty + dy) * 96 + tx + dx]) { ok = false; break; }
      if (ok) { const x = tx * 16 + 8, y = ty * 16 + 8; __ASH.teleport(x, y); return { x, y }; }
    }
    return null;
  });
  t.ok(!!spot, '找到一块右侧空旷的落脚点', spot);
  await sleep(200);
  const x0 = await g(() => __ASH.player().x);
  await page.keyboard.down('KeyD'); await sleep(420); await page.keyboard.up('KeyD'); await sleep(80);
  const x1 = await g(() => __ASH.player().x);
  t.ok(x1 > x0 + 5, '按住 D 角色能移动', { x0: Math.round(x0), x1: Math.round(x1) });
  await page.mouse.move(1000, 300); await sleep(150);
  await page.mouse.down(); await sleep(520); await page.mouse.up(); await sleep(120);
  r = await g(() => { const p = __ASH.player(), w = p.weapons[p.active]; return { wslot: p.active, wid: w ? w.def.id : null, mag: w ? w.mag : null, defMag: w ? w.def.mag : null, shots: __ASH.raid.shots }; });
t.ok(r.wslot === 0 && r.wid === 'akm' && r.defMag === 30, '起步在 1 号位带一把 AKM（满弹匣 30 发）', r);
  t.ok(r.mag !== null && r.mag < r.defMag, '按住左键能开枪（弹匣减少）', r);
  r = await g(() => { const cs = __ASH.containers(); const c = cs.find(c => c.items && c.items.length && !c.tut) || cs[0]; __ASH.teleport(c.x, c.y + 14); __ASH.openLoot(c); return { items: c.items.length, name: c.name }; });
  await sleep(350);
  r = Object.assign(r, await g(() => ({ mode: __ASH.mode, vis: !document.querySelector('#screenLoot').classList.contains('hidden') })));
  t.ok(r.mode === 'loot' && r.vis, '打开容器进入搜刮界面', r);
  await g(() => __ASH.closeLoot()); await sleep(300);
  r = await g(() => ({ mode: __ASH.mode, lootHidden: document.querySelector('#screenLoot').classList.contains('hidden') }));
  t.ok(r.mode === 'play' && r.lootHidden, '关闭搜刮回到对局', r);
  await g(() => __ASH.endRaid('extracted', null)); await sleep(450);
  r = await g(() => ({ mode: __ASH.mode, vis: !document.querySelector('#screenResult').classList.contains('hidden'), title: document.querySelector('#resultTitle').textContent.trim() }));
  t.ok(r.mode === 'result' && r.vis, '撤离 → 结算界面', r);
  await page.click('#btnAgain'); await sleep(500);
  r = await g(() => ({ mode: __ASH.mode, vis: !document.querySelector('#screenChar').classList.contains('hidden') }));
  t.ok(r.mode === 'char' && r.vis, '结算点「返回角色」→ 角色页', r);
  await t.end([page]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
