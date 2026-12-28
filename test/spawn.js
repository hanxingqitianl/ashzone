'use strict';
// v4.3 出生点回归：能被 chooseSpawn 选中的格子必须「站得住 + 走得动」
// 背景：地图上有几处「站得下但四面走不动」的死角（如两排实心格之间 1 格宽的死胡同），落在上面的人出不来。
const { launch, open, T } = require('./_cur');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await launch();
  const page = await open(browser);
  const t = T(browser);

  // --- 1. 静态检查：老坑必须被判定为「走不动」，且被 chooseSpawn 的全部候选筛掉 ---
  const st = await page.evaluate(() => {
    const A = __ASH, GW = A.GW, GH = A.GH, TS = A.TS;
    const solid = A.world.solid, tile = A.world.tile;
    const bad = [];
    let cand = 0;
    for (let ty = 6; ty < GH - 6; ty++) for (let tx = 6; tx < GW - 6; tx++) {
      if (solid[ty * GW + tx] || tile[ty * GW + tx] === 5 /* T_WATER */) continue;
      const x = tx * TS + 8, y = ty * TS + 8;
      if (A.nearExitZone(x, y)) continue;
      if (A.blockedCircle(x, y, 6)) continue;   // chooseSpawn 本身的净空条件
      cand++;
      if (!A.spawnFree(x, y)) bad.push([tx, ty]);
    }
    const slit = A.spawnFree(26 * TS + 8, 19 * TS + 8);   // 夹在两排实心格之间的 1 格宽死胡同
    return {
      cand, bad,
      slitBlocked: slit === false,
      slitReach: A.spawnReachable(26 * TS + 8, 19 * TS + 8),
      safe: A.safeSpawn(),
      safeOk: A.spawnFree(A.safeSpawn().x, A.safeSpawn().y),
      badKeys: bad.map(b => b[0] + ',' + b[1])
    };
  });
  console.log('INFO 净空候选格 ' + st.cand + '，其中「站得下但走不动」的死角 ' + st.bad.length + ' 个：' + st.badKeys.join(' '));
  t.ok(st.bad.length > 0, '图上确实存在「站得下但走不动」的死角（就是会卡死出生的那种坑）', st.badKeys);
  t.ok(st.slitBlocked === true, '两排实心格之间的 1 格宽死胡同被判定为走不动', st.slitReach);
  t.ok(st.safeOk === true, '兜底 safeSpawn() 落点也站得住走得动', st.safe);

  // --- 2. 抽 400 次出生点：全部 spawnFree，且不再落在老坑 ---
  const pick = await page.evaluate((deadKeys) => {
    const A = __ASH; let bad = 0, dead = 0, nearExit = 0;
    const deadSet = new Set(deadKeys);
    for (let i = 0; i < 400; i++) {
      const p = A.chooseSpawn();
      if (!A.spawnFree(p.x, p.y)) bad++;
      if (deadSet.has(Math.floor(p.x / A.TS) + ',' + Math.floor(p.y / A.TS))) dead++;
      if (A.nearExitZone(p.x, p.y)) nearExit++;
    }
    return { bad, dead, nearExit };
  }, st.badKeys);
  t.ok(pick.bad === 0, '抽 400 次 chooseSpawn 全部站得住走得动', pick);
  t.ok(pick.dead === 0, '抽 400 次没有一次落进走不动的死角', pick);
  t.ok(pick.nearExit === 0, '抽 400 次没有一次贴着撤离点出生', pick);

  // --- 3. 真开局 60 局：出生点可移动（四向至少一个方向能走 4px） ---
  const raids = await page.evaluate(async () => {
    const A = __ASH;
    const canMove = (p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const x = p.x, y = p.y;
      A.moveCircle(p, dx * 4, dy * 4);
      const moved = Math.abs(p.x - x) > 1 || Math.abs(p.y - y) > 1;
      p.x = x; p.y = y;
      return moved;
    });
    const out = { n: 0, badFree: 0, stuck: 0, samples: [] };
    for (let i = 0; i < 60; i++) {
      A.startRaid();
      await new Promise(r => setTimeout(r, 60));
      const p = A.raid.player;
      out.n++;
      if (!A.spawnFree(p.x, p.y)) { out.badFree++; if (out.samples.length < 5) out.samples.push([Math.round(p.x), Math.round(p.y)]); }
      if (!canMove(p)) { out.stuck++; if (out.samples.length < 5) out.samples.push([Math.round(p.x), Math.round(p.y)]); }
    }
    return out;
  });
  t.ok(raids.badFree === 0, '连开 60 局：出生点全部 spawnFree', raids);
  t.ok(raids.stuck === 0, '连开 60 局：出生后四个方向至少能走一步', raids);

  // --- 4. 兜底：把人物丢进老坑，下一帧必须被抬出来 ---
  const rescue = await page.evaluate(async () => {
    const A = __ASH;
    if (A.mode !== 'play') A.startRaid();
    await new Promise(r => setTimeout(r, 80));
    A.teleport(26 * A.TS + 8, 19 * A.TS + 8);   // 丢进那条 1 格宽死胡同
    await new Promise(r => setTimeout(r, 800));
    const p = A.raid.player;
    const x = p.x, y = p.y;
    const canMove = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      A.moveCircle(p, dx * 4, dy * 4);
      const moved = Math.abs(p.x - x) > 1 || Math.abs(p.y - y) > 1;
      p.x = x; p.y = y; return moved;
    });
    return { x: Math.round(x), y: Math.round(y), left: (Math.floor(x / A.TS) !== 26 || Math.floor(y / A.TS) !== 19), canMove, free: A.spawnFree(x, y) };
  });
  t.ok(rescue.left, '被丢进死胡同的人会被挪出来', rescue);
  t.ok(rescue.canMove, '挪走之后能正常移动', rescue);

  await t.end([page]);
})();
