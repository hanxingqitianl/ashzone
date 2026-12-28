// v4.8 · 操作手感回归（v4.13 改回俯视后：WASD = 屏幕上下左右 / 起步刹车缓动 / 朝向背面贴图）
const { launch, open, T, sleep } = require('./_cur');
(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser);
  const g = f => page.evaluate(f);
  // 1) 单位换算：屏幕方向 → 世界方向
  const u = await g(() => {
    const d = __ASH.isoInputDir;
    return { D: d(1, 0), W: d(0, -1), S: d(0, 1), A: d(-1, 0), WD: d(1, -1), zero: d(0, 0) };
  });
  t.ok(u.D[0] === 1 && u.D[1] === 0, "按 D → 世界 (+1,0)（屏幕正右）", u.D);
  t.ok(u.W[0] === 0 && u.W[1] === -1, "按 W → 世界 (0,−1)（屏幕正上）", u.W);
  t.ok(u.S[0] === 0 && u.S[1] === 1, "按 S → 世界 (0,+1)（屏幕正下）", u.S);
  t.ok(u.A[0] === -1 && u.A[1] === 0, "按 A → 世界 (−1,0)（屏幕正左）", u.A);
  t.ok(u.D[0] * u.D[0] + u.D[1] * u.D[1] > 0.999, "世界方向已归一（速度大小不变）", u.D);
  t.ok(Math.abs(u.WD[0] - Math.SQRT1_2) < 1e-6 && Math.abs(u.WD[1] + Math.SQRT1_2) < 1e-6, "W+D → 世界右上 (√½,−√½)（屏幕上右）", u.WD);
  t.ok(u.zero[0] === 0 && u.zero[1] === 0, "无输入返回零向量", u.zero);
  // 2) 实机：四个方向走 420ms，看屏幕轴上的位移
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); __ASH.showCharScreen(); __ASH.deployRaid(); });
  await sleep(700);
  const spot = await g(() => {
    const solid = __ASH.world.solid;
    for (let ty = 8; ty < 76; ty++) for (let tx = 8; tx < 84; tx++) {
      let ok = true; for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3; dx++) if (solid[(ty + dy) * 96 + tx + dx]) { ok = false; break; }
      if (ok) { const x = tx * 16 + 8, y = ty * 16 + 8; __ASH.teleport(x, y); return { x, y }; }
    }
    return null;
  });
  t.ok(!!spot, "找到一块空旷落脚点", spot);
  const sc = () => g(() => { const p = __ASH.player(); return { sx: p.x, sy: p.y }; });
  async function walk(code) {
    await page.evaluate((sp) => { __ASH.teleport(sp.x, sp.y); const p = __ASH.player(); p.vx = 0; p.vy = 0; }, spot);
    await sleep(260);
    const a = await sc();
    await page.keyboard.down(code); await sleep(420); await page.keyboard.up(code); await sleep(60);
    const b = await sc();
    return { dx: +(b.sx - a.sx).toFixed(1), dy: +(b.sy - a.sy).toFixed(1) };
  }
  const dD = await walk("KeyD"), dW = await walk("KeyW"), dS = await walk("KeyS"), dA = await walk("KeyA");
  t.ok(dD.dx > 10 && Math.abs(dD.dy) < 8, "按 D：屏幕向右走（无上下漂移）", dD);
  t.ok(dW.dy < -9 && Math.abs(dW.dx) < 8, "按 W：屏幕向上走（无左右漂移）", dW);
  t.ok(dS.dy > 9 && Math.abs(dS.dx) < 8, "按 S：屏幕向下走（无左右漂移）", dS);
  t.ok(dA.dx < -10 && Math.abs(dA.dy) < 8, "按 A：屏幕向左走（无上下漂移）", dA);
  // 3) 起步/刹车缓动
  await page.evaluate((sp) => { __ASH.teleport(sp.x, sp.y); const p = __ASH.player(); p.vx = 0; p.vy = 0; }, spot);
  await page.keyboard.down("KeyD"); await sleep(70);
  const vMid = await g(() => { const p = __ASH.player(); return Math.hypot(p.vx, p.vy); });
  await sleep(400);
  const vMax = await g(() => { const p = __ASH.player(); return Math.hypot(p.vx, p.vy); });
  await page.keyboard.up("KeyD"); await sleep(300);
  const vStop = await g(() => { const p = __ASH.player(); return Math.hypot(p.vx, p.vy); });
  t.ok(vMid > 0.3 && vMid < vMax * 0.95, "刚按下时速度还在缓动上升", { vMid: +vMid.toFixed(2), vMax: +vMax.toFixed(2) });
  t.ok(vMax > 0.92, "按住后加速到满速", +vMax.toFixed(2));
  t.ok(vStop < 0.2, "松手后 0.3s 内基本停下（<20% 速度）", +vStop.toFixed(3));
  // 4) 人物背面贴图
  const spr = await g(() => {
    const A = __ASH, f = A.SPR.player[0], b = A.SPR.playerB[0];
    return { hasB: !!(A.SPR.playerB && A.SPR.playerB.length === 2), w: b && b.width, h: b && b.height, same: f.toDataURL() === b.toDataURL(), zB: !!(A.SPR.zombieB && A.SPR.scavB) };
  });
  t.ok(spr.hasB && spr.w === 48 && spr.h === 72, "有 2 帧背面贴图（48×72）", spr);
  t.ok(!spr.same, "背面贴图和正面不同", spr);
  t.ok(spr.zB, "行尸 / 拾荒者也有背面贴图", spr);
  await t.end([page]);
})().catch(e => { console.error("ERR", e && e.stack || e); process.exit(1); });