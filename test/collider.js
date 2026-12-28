'use strict';
// v4.3 碰撞体对齐：地图上「看得见的轮廓」=「挡人的轮廓」
// 以前道具一律 markSolid 占满 16×16 整格（汽车还按 2×3 格 +3px 外扩），
// 结果车旁边有 3~7px 的隐形墙、树与树之间 1 格空隙走不过去。现在改成像素矩形（world.rects）。
const { launch, open, T, sleep, SHOTS } = require('./_cur');

function isCar(p) {
  const w = p.img.width, h = p.img.height;
  return (w === 26 && (h === 40 || h === 46)) || (h === 26 && (w === 40 || w === 46));
}

(async () => {
  const browser = await launch();
  const page = await open(browser);
  const t = T(browser);
  const g = (f, arg) => page.evaluate(f, arg);
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });
  await page.click('#btnStart'); await sleep(700);
  t.ok((await g(() => __ASH.mode)) === 'play', '进入灰域开局（后续碰撞测试都在对局里做）');

  const st = await g(() => {
    const A = __ASH, TS = A.TS, R = A.world.rects;
    const cars = [], props = A.world.props.map(p => ({ x: p.x, y: p.y, w: p.ow || p.img.width, h: p.oh || p.img.height }));
    let outside = 0, overhang = 0, maxOver = 0;
    for (const r of R) {
      // 每个碰撞体都必须落在某个贴图的包围盒里（±1px 容差）
      let inside = false;
      for (const p of props) if (r.x >= p.x - 1 && r.y >= p.y - 1 && r.x + r.w <= p.x + p.w + 1 && r.y + r.h <= p.y + p.h + 1) { inside = true; break; }
      if (!inside) outside++;
    }
    // 汽车：枚举贴图 + 找它中心最近的矩形
    let carOk = 0, carBad = [];
    for (const pr of A.world.props) {
      { const W = pr.ow || (pr.ow || pr.img.width), H = pr.oh || (pr.oh || pr.img.height); if (!((W === 26 && (H === 40 || H === 46)) || (H === 26 && (W === 40 || W === 46)))) continue; }
      const cx = pr.x + (pr.ow || pr.img.width) / 2, cy = pr.y + (pr.oh || pr.img.height) / 2;
      let best = null, bd = 1e9;
      for (const r of R) { const d = Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy); if (d < bd) { bd = d; best = r; } }
      cars.push({ cx, cy, iw: (pr.ow || pr.img.width), ih: (pr.oh || pr.img.height), rx: best.x, ry: best.y, rw: best.w, rh: best.h });
      const horizontal = (pr.ow || pr.img.width) > (pr.oh || pr.img.height);
      const len = Math.max((pr.ow || pr.img.width), (pr.oh || pr.img.height)) - 4;
      if (horizontal && Math.abs(best.w - len) <= 1 && Math.abs(best.h - 18) <= 1 && Math.abs((best.x + best.w / 2) - cx) <= 1 && Math.abs((best.y + best.h / 2) - cy) <= 1) carOk++;
      else if (!horizontal && Math.abs(best.h - len) <= 1 && Math.abs(best.w - 18) <= 1 && Math.abs((best.x + best.w / 2) - cx) <= 1 && Math.abs((best.y + best.h / 2) - cy) <= 1) carOk++;
      else carBad.push({ iw: (pr.ow || pr.img.width), ih: (pr.oh || pr.img.height), rw: best.w, rh: best.h, dx: best.x + best.w / 2 - cx, dy: best.y + best.h / 2 - cy });
    }
    return { rects: R.length, outside, cars, carOk, carBad, blockedExists: !!A.world.blocked };
  });
  t.ok(st.rects > 250, '道具有像素碰撞体（cars / 树 / 箱子 / 路灯 / 油桶 / 石头）', { rects: st.rects });
  t.ok(st.outside === 0, '每个碰撞体都在对应贴图的包围盒里（没有飘在空处的隐形墙）', { outside: st.outside });
  t.ok(st.cars.length === 12, '地图上有 12 辆车', { n: st.cars.length });
  t.ok(st.carOk === st.cars.length, '12 辆车的碰撞体贴着车壳：长 = 图长-4、宽 18px、居中', { ok: st.carOk, bad: st.carBad.slice(0, 3) });

  // --- 2. 汽车旁的「隐形墙」确实没了 ---
  const car = st.cars[0];
  const probe = await g((c) => {
    const A = __ASH;
    const horizontal = c.iw > c.ih;
    const halfLen = Math.max(c.iw, c.ih) / 2, halfThick = Math.min(c.iw, c.ih) / 2;
    const at = (dx, dy) => ({ dx, dy, solid: A.solidAt(c.cx + dx, c.cy + dy), blk: A.blockedCircle(c.cx + dx, c.cy + dy, 2) });
    // 车壳边缘（贴图向内 2px）：长轴 halfL、短轴 halfT
    const bodyL = halfLen - 2, bodyT = halfThick - 4;
    const dx = horizontal ? 1 : 0, dy = horizontal ? 0 : 1;
    // 沿长轴：壳外 2px、壳内 2px、壳外 5px（半径 5 的人刚好贴住）
    const outX = at(dx * (bodyL + 2), dy * (bodyL + 2));
    const inX = { solid: A.solidAt(c.cx + dx * (bodyL - 2), c.cy + dy * (bodyL - 2)), blk: A.blockedCircle(c.cx + dx * (bodyL - 2), c.cy + dy * (bodyL - 2), 5) };
    // 沿短轴：壳外 2px
    const outY = at((1 - dx) * (bodyT + 2), (1 - dy) * (bodyT + 2));
    const center = { solid: A.solidAt(c.cx, c.cy), blk: A.blockedCircle(c.cx, c.cy, 5) };
    // 半径 5 的人贴着壳站：壳外 5px 处不该被挡，壳外 4px 处该被挡
    const standOk = !A.blockedCircle(c.cx + dx * (bodyL + 5), c.cy + dy * (bodyL + 5), 5);
    const standTooClose = A.blockedCircle(c.cx + dx * (bodyL + 4), c.cy + dy * (bodyL + 4), 5);
    // 粗网格（寻路 / 生成 / 小地图）仍然把车所在格标成 blocked
    const tx = Math.floor(c.cx / A.TS), ty = Math.floor(c.cy / A.TS);
    return { outX, outY, inX, center, standOk, standTooClose, coarse: A.tileBlocked(tx, ty), hardSolidOnCar: A.world.solid[ty * A.GW + tx] === 1 };
  }, car);
  t.ok(probe.outX.solid === false && probe.outY.solid === false, '车壳外 2px 不再是实心（旧版 2×3 格 +3px 外扩会挡）', { outX: probe.outX, outY: probe.outY });
  t.ok(probe.outX.blk === false && probe.outY.blk === false, '半径 2px 的判定在壳外 2px 不再被挡（旧版被隐形墙挡住）', { outX: probe.outX, outY: probe.outY });
  t.ok(probe.center.solid === true && probe.center.blk === true, '车身正中仍然挡人挡子弹', probe.center);
  t.ok(probe.inX.solid === true && probe.inX.blk === true, '车壳内 2px 是硬的（轮廓对得上）', probe.inX);
  t.ok(probe.standOk === true && probe.standTooClose === true, '半径 5px 的人正好贴着车壳站（壳外 5px 可站、4px 被挡）', { standOk: probe.standOk, tooClose: probe.standTooClose });
  t.ok(probe.coarse === true && probe.hardSolidOnCar === false, '车所在格在粗网格上仍 blocked，但不再是硬格（寻路仍绕车，物理按像素算）', { coarse: probe.coarse, hard: probe.hardSolidOnCar });

  // --- 3. 真的走过去：按住方向键朝车走，停下时贴着车壳而不是提前 7px 停 ---
  const walk = await g((c) => {
    const A = __ASH, horizontal = c.iw > c.ih, halfLen = Math.max(c.iw, c.ih) / 2;
    const bodyL = halfLen - 2;                       // 车壳半长（贴图向内 2px）
    // 站到车正左方（沿长轴），朝 +x 走
    A.teleport(c.cx - bodyL - 26, c.cy);
    const p = A.player();
    for (let i = 0; i < 200; i++) A.moveCircle(p, 0.6, 0);
    return { x: p.x, y: p.y, gap: (c.cx - bodyL) - p.x, expect: p.r };
  }, car);
  t.ok(Math.abs(walk.gap - walk.expect) < 1.2, '按住朝车走，停在「车壳 - 半径」处（不再提前 3~7px 停）', walk);
  t.ok(Math.abs(walk.y - car.cy) < 0.01, '沿车长轴走不会被挤开', walk);

  // --- 4. 树：只有树干挡人，两棵树之间能过；石头 / 箱子比整格小 ---
  const narrow = await g(() => {
    const A = __ASH, TS = A.TS, R = A.world.rects;
    const tree = R.filter(r => r.w <= 5 && r.h <= 10).sort((a, b) => a.h - b.h).pop();  // 树干的矩形（窄而高）
    const rock = R.filter(r => r.w === 14 && r.h === 10).pop();
    const crate = R.filter(r => r.w === 16 && r.h === 12).pop();
    const lamp = R.filter(r => r.w === 5 && r.h === 6).pop();
    const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const res = { tree: !!tree, rock: !!rock, crate: !!crate, lamp: !!lamp };
    if (tree) { const m = mid(tree); res.treeHit = A.blockedCircle(m.x, m.y, 5); res.treeSide = A.blockedCircle(tree.x - 6, tree.y + 2, 5); }
    if (rock) { const m = mid(rock); res.rockHit = A.blockedCircle(m.x, m.y, 5); res.rockSide = A.blockedCircle(rock.x - 8, m.y, 5); }
    if (crate) { const m = mid(crate); res.crateHit = A.blockedCircle(m.x, m.y, 5); res.crateSide = A.blockedCircle(crate.x - 7, m.y, 5); }
    if (lamp) { const m = mid(lamp); res.lampHit = A.blockedCircle(m.x, m.y, 3); res.lampSide = A.blockedCircle(lamp.x + 8, m.y, 3); }
    return res;
  });
  t.ok(narrow.tree && narrow.treeHit === true && narrow.treeSide === false, '树：只有树干（4~5px 宽）挡人，树干旁走得过', narrow);
  t.ok(narrow.rock && narrow.rockHit === true && narrow.rockSide === false, '石头：14×10px 碰撞体（原 16×16 整格）', narrow);
  t.ok(narrow.crate && narrow.crateHit === true && narrow.crateSide === false, '木箱：16×12px 碰撞体，紧贴箱体', narrow);
  t.ok(narrow.lamp && narrow.lampHit === true && narrow.lampSide === false, '路灯：只有灯杆底座 5×6px 挡人（原整格 16×16）', narrow);

  // --- 5. 寻路 / 出生点：站在车边也能建出流场（不会因为站在 blocked 粗格里而冻住） ---
  const flow = await g((c) => {
    const A = __ASH, halfLen = Math.max(c.iw, c.ih) / 2;
    A.teleport(c.cx - halfLen - 8, c.cy);       // 贴着车站（这一格在粗网格上是 blocked）
    A.raid.flowT = 0;
    A.update(0.05);
    const f = A.raid.flow;
    if (!f) return { flow: false };
    const realz = A.raid.enemies.filter(e => e.alive && !e.dummy).length;
    return { flow: true, defined: f.length > 0, nonZero: Array.from(f).some(v => v > 0), enemies: realz };
  }, car);
  t.ok(flow.flow === true && flow.nonZero === true, '人贴着车站时 buildFlow 仍能建出流场（车边不会把怪卡死）', flow);

  // --- 6. 出生点回归：抽 200 次 chooseSpawn 全部站得住走得动 ---
  const sp = await g(() => {
    const A = __ASH; let bad = 0;
    for (let i = 0; i < 200; i++) { const p = A.chooseSpawn(); if (!A.spawnFree(p.x, p.y)) bad++; }
    return { bad };
  });
  t.ok(sp.bad === 0, '抽 200 次 chooseSpawn 仍然全部站得住走得动', sp);

  // --- 7. 截图：把碰撞体画在地图上，肉眼核对 ---
  await g((c) => {
    const A = __ASH, cv = document.querySelector('#game');
    A.teleport(c.cx + 62, c.cy + 4);
  }, car);
  await sleep(500);
  await g(() => {
    const A = __ASH, cv = document.querySelector('#game');
    const DPR = cv.width / window.innerWidth, SC = Math.max(1, Math.round(window.innerHeight / 300)), S = SC * DPR;
    const VW = cv.width / S, VH = cv.height / S, TS = A.TS;
    let ov = document.querySelector('#dbgRect');
    if (!ov) { ov = document.createElement('canvas'); ov.id = 'dbgRect'; document.body.appendChild(ov); }
    ov.width = cv.width; ov.height = cv.height;
    ov.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:99999;image-rendering:pixelated';
    const g2 = ov.getContext('2d'); g2.setTransform(S, 0, 0, S, -A.cam.x * S, -A.cam.y * S);
    for (let ty = Math.floor(A.cam.y / TS); ty < (A.cam.y + VH) / TS; ty++) for (let tx = Math.floor(A.cam.x / TS); tx < (A.cam.x + VW) / TS; tx++) {
      if (A.world.blocked[ty * A.GW + tx] === 1 && A.world.solid[ty * A.GW + tx] !== 1) { g2.fillStyle = 'rgba(80,160,255,.35)'; g2.fillRect(tx * TS, ty * TS, TS, TS); }
    }
    for (const r of A.world.rects) { g2.strokeStyle = 'rgba(255,70,70,.95)'; g2.lineWidth = 0.6; g2.strokeRect(r.x + 0.3, r.y + 0.3, r.w - 0.6, r.h - 0.6); }
  });
  await sleep(150);
  await page.screenshot({ path: SHOTS + '/collider_debug.png' });

  await t.end([page]);
})().catch(e => { console.error(e); process.exit(1); });
