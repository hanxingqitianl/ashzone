'use strict';
// v4.4 场上规则：
//   1) 玩家出生在地图边缘
//   2) 拾荒者全场固定 5 队、都在地图边缘出生、彼此拉开、出生在建筑外、出生后往最近的建筑里走
//   3) 行尸只在建筑外生成（模板落在建筑里会被挪出来），之后游荡可以进屋
//   4) 拾荒者追人时玩家跑太远（>430px）就不再追，返回自己的建筑
const { launch, open, T, sleep } = require('./_cur');

(async () => {
  const browser = await launch();
  const page = await open(browser);
  const t = T(browser);
  await page.evaluate(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });

  // --- 1. 玩家出生在地图边缘 ---
  const pl = await page.evaluate(() => {
    const A = __ASH, WW = A.GW * A.TS, WH = A.GH * A.TS;
    let mx = 0, far = 0, inB = 0, ne = 0, nf = 0, N = 300;
    for (let i = 0; i < N; i++) {
      const p = A.chooseSpawn();
      const e = Math.min(p.x, p.y, WW - p.x, WH - p.y);
      mx = Math.max(mx, e);
      if (e > 96) far++;
      if (A.inBuildingAt(p.x, p.y, 10)) inB++;
      if (A.nearExitZone(p.x, p.y)) ne++;
      if (!A.spawnFree(p.x, p.y)) nf++;
    }
    return { N, mx, far, inB, ne, nf };
  });
  t.ok(pl.far === 0 && pl.mx <= 96, '玩家 300 次出生全部落在地图边缘（距外沿 ≤ 96px）', pl);
  t.ok(pl.inB === 0 && pl.ne === 0 && pl.nf === 0, '边缘出生点不在建筑里 / 不贴撤离点 / 站得住也走得动', pl);

  // --- 2. 每局 5 队拾荒者：全在边缘、彼此隔开、建筑外出生、都带藏身建筑 ---
  const rounds = await page.evaluate(() => {
    const A = __ASH, WW = A.GW * A.TS, WH = A.GH * A.TS;
    const edge = (x, y) => Math.min(x, y, WW - x, WH - y);
    const out = [];
    for (let k = 0; k < 6; k++) {
      A.startRaid();
      const es = A.enemies();
      const sc = es.filter(e => e.team === 's' && e.hide);
      const zs = es.filter(e => e.team === 'z');
      const sqs = [...new Set(sc.map(e => e.squad))];
      const per = sqs.map(s => sc.filter(e => e.squad === s).length);
      const first = sqs.map(s => sc.find(e => e.squad === s));
      let mnGap = 1e9;
      for (let i = 0; i < first.length; i++) for (let j = i + 1; j < first.length; j++) mnGap = Math.min(mnGap, Math.hypot(first[i].home.x - first[j].home.x, first[i].home.y - first[j].home.y));
      out.push({
        squads: sqs.length, per, total: sc.length,
        anchorEdge: Math.max(...first.map(e => edge(e.home.x, e.home.y))),
        memEdge: Math.max(...sc.map(e => edge(e.home.x, e.home.y))),
        mnGap: Math.round(mnGap),
        spawnInB: sc.filter(e => A.inBuildingAt(e.home.x, e.home.y, 0)).length,
        hideInB: sc.every(e => !!A.inBuildingAt(e.hide.x, e.hide.y, 0)),
        nearOk: first.every(e => A.nearestBuilding(e.home.x, e.home.y).name === e.hideB),
        flowOk: sc.every(e => !!e.flowHome && !!A.flowNext(e.x, e.y, e.flowHome)),
        zs: zs.length,
        zInB: zs.filter(e => A.inBuildingAt(e.home.x, e.home.y, 0)).length,
        zHide: zs.filter(e => e.hide).length
      });
      A.endRaid('dead', null);
    }
    return out;
  });
  t.ok(rounds.every(r => r.squads === 5), '每一局场上正好 5 队拾荒者（6 局抽检）', rounds.map(r => r.squads));
  t.ok(rounds.every(r => r.per.every(n => n >= 1 && n <= 4) && r.total >= 8 && r.total <= 20), '每队 2–4 人（个别被扣到 1 人），一局 8–20 个拾荒者', rounds.map(r => r.per.join('/') + '=' + r.total));
  t.ok(rounds.every(r => r.mnGap >= 250), '队伍出生点彼此拉开（队间距 ≥ 250px，不再扎堆）', rounds.map(r => r.mnGap));
  t.ok(rounds.every(r => r.anchorEdge <= 96), '每队队长的出生点在地图边缘（距外沿 ≤ 96px）', rounds.map(r => r.anchorEdge));
  t.ok(rounds.every(r => r.memEdge <= 160), '队员也都生在边缘带里（距外沿 ≤ 160px）', rounds.map(r => r.memEdge));
  t.ok(rounds.every(r => r.spawnInB === 0), '拾荒者不会刷在建筑里', rounds.map(r => r.spawnInB));
  t.ok(rounds.every(r => r.hideInB && r.nearOk), '每个拾荒者的藏身点都在「离出生点最近的那栋建筑」里', rounds.map(r => r.hideInB + '/' + r.nearOk));
  t.ok(rounds.every(r => r.flowOk), '每个拾荒者都有回建筑的流场（追丢后能找路回去）', rounds.map(r => r.flowOk));

  // --- 3. 行尸只在建筑外生成 ---
  t.ok(rounds.every(r => r.zInB === 0 && r.zs >= 8), '行尸全部在建筑外生成（建筑里的 5 个模板已挪到最近的建筑外）', rounds.map(r => r.zInB + '/' + r.zs));
  t.ok(rounds.every(r => r.zHide === 0), '行尸没有藏身建筑（只在外头游荡，可能顺势走进屋里）', rounds.map(r => r.zHide));

  // --- 4. 拾荒者出生后往最近的建筑里走（40 秒内至少进屋过一次） ---
  const walk = await page.evaluate(() => {
    const A = __ASH;
    A.startRaid();
    const sc = A.enemies().filter(e => e.hide);
    // 把玩家挪到离所有拾荒者都远的地方，免得它们一出生就看见人、跑去追（那是另一段测的事）
    let spot = null;
    for (let i = 0; i < 600 && !spot; i++) { const c = A.chooseSpawn(); if (sc.every(e => Math.hypot(e.x - c.x, e.y - c.y) > 520)) spot = c; }
    if (spot) A.teleport(spot.x, spot.y); else A.teleport(900, 60);
    const ever = new Set();
    // 按 0.05s 的步长手动推进 60 秒模拟时间（rAF 的 dt 有 0.05 上限，页面忙时真实等待 40 秒不等于模拟 40 秒）
    for (let i = 0; i < 1200; i++) {
      A.update(0.05);
      for (const e of sc) if (A.inBuildingAt(e.x, e.y, 0)) ever.add(e);
    }
    const out = {
      n: sc.length,
      reached: ever.size,
      insideAt40: sc.filter(e => A.inBuildingAt(e.x, e.y, 0)).length,
      alertNow: sc.filter(e => e.alert).length
    };
    A.endRaid('dead', null);
    return out;
  });
  t.ok(walk.reached >= Math.ceil(walk.n * 0.6), '出生后 60 秒内，六成以上的拾荒者都进屋过（' + walk.reached + '/' + walk.n + '，其中 ' + walk.insideAt40 + ' 个 40 秒时还在屋里）', walk);

  // --- 5. 追丢：玩家跑过远（>430px）就不追、返回自己的建筑 ---
  const chase = await page.evaluate(() => {
    const A = __ASH, GW = A.GW, GH = A.GH, TS = A.TS;
    A.startRaid();
    const es = A.enemies();
    const zs = es.filter(e => e.team === 'z');
    // 挑一个离行尸最远的拾荒者，免得它去追行尸
    let best = null, bestD = -1;
    for (const e of es.filter(x => x.hide)) {
      const dz = Math.min(...zs.map(z => Math.hypot(z.x - e.x, z.y - e.y)));
      if (dz > bestD) { bestD = dz; best = e; }
    }
    const s = best;
    for (const o of es) if (o !== s && o.squad !== s.squad) o.alive = false;   // 本段只测「跑远 → 放弃 → 回家」，把行尸和其他小队放倒
    s.alert = true;                                    // 视为已经在追玩家
    const dH0 = Math.hypot(s.x - s.hide.x, s.y - s.hide.y);
    // 把玩家丢到离它 >700px 的角落
    let far = null;
    for (let i = 0; i < 400 && !far; i++) { const p = A.chooseSpawn(); if (Math.hypot(p.x - s.x, p.y - s.y) > 700) far = p; }
    A.teleport(far.x, far.y);
    for (let i = 0; i < 20; i++) A.update(0.05);            // 模拟 1 秒
    const alertAfter = s.alert;
    const dP = Math.hypot(s.x - A.player().x, s.y - A.player().y);
    const dH1 = Math.hypot(s.x - s.hide.x, s.y - s.hide.y);
    let dHmin = dH1;
    for (let i = 0; i < 120; i++) { A.update(0.05); dHmin = Math.min(dHmin, Math.hypot(s.x - s.hide.x, s.y - s.hide.y)); }   // 再走 6 秒
    const dH2 = Math.hypot(s.x - s.hide.x, s.y - s.hide.y);
    const out = { dP: Math.round(dP), alertAfter, dH0: Math.round(dH0), dH1: Math.round(dH1), dHmin: Math.round(dHmin), dH2: Math.round(dH2) };
    A.endRaid('dead', null);
    return out;
  });
  t.ok(chase.dP > 430 && chase.alertAfter === false, '玩家跑出 430px 以外 → 拾荒者立刻放弃追击（alert 熄掉）', chase);
  t.ok(chase.dHmin < chase.dH1 - 8 && chase.dH2 <= chase.dH0, '放弃追击后往自己的建筑走（离藏身点越来越近）', chase);

  // --- 6. 看到玩家会追，跑远后停下并回家 ---
  const live = await page.evaluate(async () => {
    const A = __ASH;
    A.startRaid();
    A.raid.grace = 0;            // 跳过开局 6 秒保护期，否则敌人「看不见」玩家
    const es = A.enemies();
    // 本段只测「看见玩家 → 追；玩家跑远 → 放弃回家」：行尸和其他小队放倒，免得把它引走
    const sq0 = (es.find(e => e.team === 's' && e.squad >= 0) || {}).squad;
    for (const o of es) if (o.team !== 's' || o.squad !== sq0) o.alive = false;
    const sc = es.filter(e => e.hide && e.alive);
    let s = null, spot = null;
    for (const e of sc) {
      for (const rr of [50, 70, 90, 110]) {
        for (let k = 0; k < 16 && !spot; k++) {
          const a = k / 16 * Math.PI * 2, x = e.x + Math.cos(a) * rr, y = e.y + Math.sin(a) * rr;
          if (x < 8 || y < 8 || x > A.GW * A.TS - 8 || y > A.GH * A.TS - 8) continue;
          if (A.blockedCircle(x, y, 6) || !A.hasLOS(x, y - 7, e.x, e.y - 7)) continue;
          spot = { x, y };
        }
      }
      if (spot) { s = e; break; }
    }
    if (!s) return { skip: true };
    A.teleport(spot.x, spot.y);
    let saw = false;
    for (let i = 0; i < 30 && !saw; i++) { await new Promise(r => setTimeout(r, 150)); saw = s.alert; }
    const d0 = Math.hypot(s.x - A.player().x, s.y - A.player().y);
    const far = (() => { for (let i = 0; i < 400; i++) { const p = A.chooseSpawn(); if (Math.hypot(p.x - s.x, p.y - s.y) > 700) return p; } return null; })();
    A.teleport(far.x, far.y);
    await new Promise(r => setTimeout(r, 1200));
    const droppedAt = !s.alert;
    const dH1 = Math.hypot(s.x - s.hide.x, s.y - s.hide.y);
    // 回建筑是一段绕路的流场路径（还可能被别的行尸拉回战斗），不能只看 3 秒后的直线距离：
    // 最多看 22 秒，只要「走到家附近」或「比刚脱战那会儿至少近了 12px」就算撤回。
    let dH2 = dH1, minD = dH1;
    for (let i = 0; i < 110; i++) {
      await new Promise(r => setTimeout(r, 200));
      dH2 = Math.hypot(s.x - s.hide.x, s.y - s.hide.y);
      minD = Math.min(minD, dH2);
      if (dH2 <= 22 || minD <= dH1 - 12) break;
    }
    const out = { skip: false, saw, d0: Math.round(d0), droppedAt, dH1: Math.round(dH1), dH2: Math.round(dH2), minD: Math.round(minD) };
    A.endRaid('dead', null);
    return out;
  });
  if (live.skip) console.log('INFO 第 6 项跳过：本局没找到能直视玩家的拾荒者');
  else {
    t.ok(live.saw === true, '玩家靠近到 70px 内 → 拾荒者发现并进入追击', live);
    t.ok(live.droppedAt === true, '玩家跑远后追击中断', live);
    t.ok(live.minD <= 22 || live.minD <= live.dH1 - 12, '中断后往建筑里撤回（22s 内走到家附近 / 距离至少缩短 12px）', live);
  }

  await t.end([page]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
