// v4.3 现行规则 · 瞄准手感：角色朝准星 / 镜头不随瞄准漂移 / 移动时镜头跟随
const { launch, open, T, sleep } = require('./_cur');
const norm = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser);
  const g = f => page.evaluate(f);
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); __ASH.showCharScreen(); __ASH.deployRaid(); });
  await sleep(700);
  // 站到一个四周空旷的位置，别让镜头被地图边缘/墙卡住（出生点随机，直接按 D 可能顶到 clamp/wall）
  const spot = await g(() => {
    const solid = __ASH.world.solid;
    for (let ty = 6; ty < 78; ty++) for (let tx = 6; tx < 86; tx++) {
      let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 10; dx++) if (solid[(ty + dy) * 96 + tx + dx]) { ok = false; break; }
      if (ok) { const x = tx * 16 + 8, y = ty * 16 + 8; __ASH.teleport(x, y); return { x, y }; }
    }
    return null;
  });
  t.ok(!!spot, '找到一块空旷落脚点', spot);
  await g(() => { const p = __ASH.player(); __ASH.teleport(p.x, p.y); });
  // 等镜头彻底停稳（lerp 收敛后还有零点几像素的尾巴，别把收敛尾巴当成“瞄准漂移”）
  let cPrev = null, c0 = null;
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    const c = await g(() => ({ x: __ASH.cam.x, y: __ASH.cam.y }));
    if (cPrev && Math.abs(c.x - cPrev.x) < 1e-4 && Math.abs(c.y - cPrev.y) < 1e-4) { c0 = c; break; }
    cPrev = c; c0 = c;
  }
  t.ok(c0 && cPrev && Math.abs(c0.x - cPrev.x) < 1e-4 && Math.abs(c0.y - cPrev.y) < 1e-4, '镜头在瞄准测试前已停稳', { c0, cPrev });
  await page.mouse.move(1350, 420); await sleep(200);
  const a1 = await g(() => ({ aim: __ASH.player().aim, cam: { x: __ASH.cam.x, y: __ASH.cam.y } }));
  await page.mouse.move(60, 420); await sleep(200);
  const a2 = await g(() => ({ aim: __ASH.player().aim, cam: { x: __ASH.cam.x, y: __ASH.cam.y } }));
  t.ok(Math.abs(norm(a2.aim - a1.aim)) > 2.4, '光标从右移到左 → 角色朝向转过约 180°', { right: +a1.aim.toFixed(2), left: +a2.aim.toFixed(2) });
  t.ok(Math.abs(norm(a2.aim - a1.aim)) > Math.PI - 0.4 && Math.abs(norm(a2.aim - a1.aim)) < Math.PI + 0.4, '左右瞄准大致正相反', +Math.abs(norm(a2.aim - a1.aim)).toFixed(2));
  t.ok(Math.abs(a1.cam.x - c0.x) < 0.05 && Math.abs(a1.cam.y - c0.y) < 0.05 && Math.abs(a2.cam.x - c0.x) < 0.05 && Math.abs(a2.cam.y - c0.y) < 0.05, '瞄准时镜头不漂移', { c0, a1: a1.cam, a2: a2.cam });
  await page.keyboard.down('KeyD'); await sleep(450); await page.keyboard.up('KeyD'); await sleep(100);
  const c1 = await g(() => ({ x: __ASH.cam.x, y: __ASH.cam.y, px: __ASH.player().x }));
  t.ok(c1.x > c0.x + 1, '角色移动时镜头跟随', { camX0: Math.round(c0.x), camX1: Math.round(c1.x) });
  await page.mouse.move(1350, 420); await sleep(200);
  const a3 = await g(() => __ASH.player().aim);
  await page.keyboard.down('KeyD'); await sleep(380);
  const a4 = await g(() => __ASH.player().aim);
  await page.keyboard.up('KeyD'); await sleep(80);
  t.ok(Math.abs(norm(a4)) < 0.95 && Math.abs(norm(a3)) < 0.95, '移动过程中角色仍朝右侧光标（不锁定移动方向）', { before: +a3.toFixed(2), during: +a4.toFixed(2) });   // 等轴测：屏幕右 ≈ 世界 -45°(≈-0.79 rad)，移动时镜头跟随之字形抖动，阈值放宽到 0.95
  await t.end([page]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
