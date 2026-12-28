'use strict';
// v4.3 搜索必须「看得见」：隔着一格厚的墙不能弹出「搜索」提示、按 E 也不能开始读条、更打不开搜索面板。
// （以前 updateInteraction 只看距离 < 30px，墙那边 1 格内的箱子/车/尸体都能隔墙搜。）
const { launch, open, T, sleep } = require('./_cur');

(async () => {
  const browser = await launch();
  const page = await open(browser);
  const t = T(browser);
  const g = (f, arg) => page.evaluate(f, arg);
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });
  await page.click('#btnStart'); await sleep(700);
  t.ok((await g(() => __ASH.mode)) === 'play', '进入灰域开局');

  // 找一堵「竖直的 1 格厚墙」：墙格实心，左右两格都站得住
  const spot = await g(() => {
    const A = __ASH, TS = A.TS;
    for (let ty = 4; ty < A.GH - 4; ty++) for (let tx = 4; tx < A.GW - 4; tx++) {
      const cx = tx * TS + 8, cy = ty * TS + 8;
      if (!A.solidAt(cx, cy)) continue;
      if (A.solidAt(cx - TS, cy) || A.solidAt(cx + TS, cy) || A.solidAt(cx, cy - TS) || A.solidAt(cx, cy + TS)) continue;
      if (A.solidAt(cx - 6, cy) || A.solidAt(cx + 6, cy)) continue;
      if (A.blockedCircle(cx - 14, cy, 5) || A.blockedCircle(cx + 14, cy, 5)) continue;
      return { cx, cy };
    }
    return null;
  });
  t.ok(!!spot, '地图上找到一堵左右两侧都能站的墙', spot);

  // 摆一个假容器在墙的另一侧：玩家在 cx-14，容器在 cx+14 → 相距 28 < 30（若只看距离就能搜到）
  const r1 = await g((s) => {
    const A = __ASH;
    A.raid.containers.length = 0;
    A.raid.searchTarget = null; A.raid.searchT = 0;
    A.raid.containers.push({ kind: 'crate', name: '测试木箱', table: '', fixed: [], x: s.cx + 14, y: s.cy, sortY: s.cy, items: [{ id: 'scrap', count: 1 }] });
    A.teleport(s.cx - 14, s.cy);
    for (let i = 0; i < 6; i++) A.update(0.05);
    const p = document.querySelector('#prompt');
    return { near: !!A.raid.near, hidden: p.classList.contains('hidden'), txt: (document.querySelector('#promptText') || {}).textContent || '' };
  }, spot);
  t.ok(r1.near === false, '隔墙的容器不会被选成近距目标', r1);
  t.ok(r1.hidden === true, '隔墙时不显示「搜索」提示', r1);

  // 隔墙按 E：不能进入搜索读条，更不能打开面板
  await page.keyboard.press('KeyE'); await sleep(150);
  const r2 = await g(() => { const A = __ASH; for (let i = 0; i < 4; i++) A.update(0.05); return { st: !!A.raid.searchTarget, mode: A.mode }; });
  t.ok(r2.st === false && r2.mode === 'play', '隔墙按 E 不会开始搜索读条', r2);

  // 走到同侧 12px：应当立刻能搜
  const r3 = await g((s) => {
    const A = __ASH;
    A.raid.containers[0].x = s.cx - 14 + 12;
    for (let i = 0; i < 6; i++) A.update(0.05);
    return { near: !!A.raid.near, name: A.raid.near && A.raid.near.name, hidden: document.querySelector('#prompt').classList.contains('hidden') };
  }, spot);
  t.ok(r3.near === true && r3.name === '测试木箱', '同侧 12px 的容器可以搜', r3);
  t.ok(r3.hidden === false, '同侧时显示「搜索」提示', r3);

  // 同侧按 E → 读条完成 → 打开搜索面板
  await page.keyboard.press('KeyE');
  for (let i = 0; i < 80; i++) { await g(() => __ASH.update(0.05)); if ((await g(() => __ASH.mode)) === 'loot') break; }
  t.ok((await g(() => __ASH.mode)) === 'loot', '同侧按 E 读完条能打开搜索面板');
  await g(() => __ASH.closeLoot());
  await sleep(100);

  // 隔着墙的「车」同样搜不到；贴在同侧可以
  const r4 = await g((s) => {
    const A = __ASH;
    A.raid.containers.length = 0;
    A.raid.containers.push({ kind: 'car', name: '测试轿车', table: '', fixed: [], x: s.cx + 14, y: s.cy, sortY: s.cy, items: [{ id: 'scrap', count: 1 }] });
    A.teleport(s.cx - 14, s.cy);
    for (let i = 0; i < 6; i++) A.update(0.05);
    const far = !!A.raid.near;
    A.raid.containers[0].x = s.cx - 14 + 13;
    for (let i = 0; i < 6; i++) A.update(0.05);
    return { far, near: !!A.raid.near };
  }, spot);
  t.ok(r4.far === false && r4.near === true, '隔着墙的车搜不到，同侧的车可以搜', r4);

  // 超过 30px：同侧也搜不到（距离限制仍在）
  const r5 = await g((s) => {
    const A = __ASH;
    A.raid.containers[0].x = s.cx - 14 + 45; A.raid.containers[0].y = s.cy;
    for (let i = 0; i < 6; i++) A.update(0.05);
    return !!A.raid.near;
  }, spot);
  t.ok(r5 === false, '同侧但超过 30px 仍然搜不到', r5);

  // 真实容器抽样：站在真实容器旁边（四周找一块能站的地方、中间没有墙）仍然能搜到
  const r6 = await g(() => {
    const A = __ASH, bak = A.world.containers.map(c => ({ kind: c.kind, name: c.name, x: c.x, y: c.y }));
    let ok = 0, bad = [], tried = 0, pushed = 0;
    for (const c of bak) {
      let spot = null;
      for (let d = 13; d <= 22 && !spot; d += 3) for (let k = 0; k < 24 && !spot; k++) {
        const a = k * Math.PI / 12, ux = Math.cos(a), uy = Math.sin(a), x = c.x + ux * d, y = c.y + uy * d;
        if (A.blockedCircle(x, y, 5)) continue;
        // 候选点与容器之间不能隔着墙（否则站在墙上另一边本来就不该搜到）
        if (!A.hasLOS(x, y, c.x + ux * 12, c.y + uy * 12)) continue;
        spot = { x, y };
      }
      if (!spot) continue;
      tried++;
      A.teleport(spot.x, spot.y);
      A.raid.containers.length = 0;
      A.raid.containers.push({ kind: c.kind, name: c.name, x: c.x, y: c.y, items: [{ id: 'scrap', count: 1 }] });
      for (let i = 0; i < 4; i++) A.update(0.05);
      const dd = Math.hypot(c.x - A.raid.player.x, c.y - A.raid.player.y);
      if (dd >= 29.5) { pushed++; tried--; }   // 站位被碰撞 / 怪挤开了，超出 30px 距离限制 —— 不是视线问题
      else if (A.raid.near) ok++; else bad.push({ name: c.name, x: c.x, y: c.y, px: A.raid.player.x, py: A.raid.player.y, dd });
      A.raid.containers.length = 0; for (const b of bak) A.raid.containers.push(b);
    }
    return { tried, ok, pushed, bad: bad.slice(0, 5) };
  });
  t.ok(r6.tried >= 50 && r6.ok === r6.tried, '站在真实容器旁边（同侧无障碍）都能搜到（' + r6.ok + '/' + r6.tried + '，被挤开 ' + r6.pushed + '）', r6);

  await t.end([page]);
})().catch(e => { console.error(e); process.exit(1); });
