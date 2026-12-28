// v4.3 现行规则 · 844×390 触屏：主界面可点、摇杆/按钮显示、能开局、能拖动摇杆移动
const { launch, open, T, sleep, SHOTS } = require('./_cur');
(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser, { w: 844, h: 390, touch: true, mobile: true, dpr: 2 });
  const g = f => page.evaluate(f);
  let r = await g(() => { const q = document.querySelector.bind(document); const vis = s => { const e = q(s); if (!e) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).display !== 'none'; }; return { touch: document.body.classList.contains('touch'), mode: __ASH.mode, sw: document.documentElement.scrollWidth, iw: innerWidth, btn: ['#btnStart', '#btnChar', '#btnTradeM', '#btnShelter'].map(s => { const e = q(s); if (!e) return { s, ok: false }; const b = e.getBoundingClientRect(); return { s, ok: vis(s) && b.height >= 16 && b.width >= 40, w: Math.round(b.width), h: Math.round(b.height) }; }) }; });
  t.ok(r.touch && r.mode === 'title', '触屏设备进主界面并带 touch 类', r.touch);
  t.ok(r.sw <= r.iw + 1, '844×390 主界面无横向溢出', { sw: r.sw, iw: r.iw });
  t.ok(r.btn.every(b => b.ok), '主界面四个入口按钮可见可点（高度 ≥16px、宽度 ≥40px）', r.btn);
  await page.screenshot({ path: SHOTS + '/ui_v43_mobile_title.png' });
  await g(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });
  await page.tap('#btnStart'); await sleep(900);
  r = await g(() => { const q = document.querySelector.bind(document); const vis = s => { const e = q(s); if (!e) return false; const b = e.getBoundingClientRect(); const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 0; }; return { mode: __ASH.mode, stickL: vis('#stickL'), stickR: vis('#stickR'), act: vis('#actBtns'), reload: vis('#btnReload'), inter: vis('#btnInteract'), sw: document.documentElement.scrollWidth, iw: innerWidth, hasP: !!__ASH.player() }; });
  t.ok(r.mode === 'play' && r.hasP, '触屏点「进入灰域」能开局', r.mode);
  t.ok(r.stickL && r.stickR, '对局里左右摇杆显示', { l: r.stickL, rr: r.stickR });
  t.ok(r.act && r.reload && r.inter, '右下操作按钮（交互/换弹）显示', { act: r.act, reload: r.reload, inter: r.inter });
  t.ok(r.sw <= r.iw + 1, '对局页无横向溢出', { sw: r.sw, iw: r.iw });
  // 出生点随机：先挪到一块右侧空旷的位置，避免往右拖摇杆顶墙（与 aim.js / flow.js 同法）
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
  const p0 = await g(() => ({ x: __ASH.player().x, y: __ASH.player().y }));
  const box = await g(() => { const b = document.querySelector('#stickL').getBoundingClientRect(); return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.55 }; });
  await page.touchscreen.touchStart(box.x, box.y); await sleep(80);
  await page.touchscreen.touchMove(box.x + 36, box.y); await sleep(500);
  await page.touchscreen.touchEnd(); await sleep(150);
  const p1 = await g(() => ({ x: __ASH.player().x, y: __ASH.player().y }));
  t.ok(Math.abs(p1.x - p0.x) > 2 || Math.abs(p1.y - p0.y) > 2, '拖左摇杆能移动角色', { p0: { x: Math.round(p0.x), y: Math.round(p0.y) }, p1: { x: Math.round(p1.x), y: Math.round(p1.y) } });
  const s0 = await g(() => { const s = __ASH.raid ? __ASH.raid.shots : 0; return s; });
  const rbox = await g(() => { const b = document.querySelector('#btnReload').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await page.touchscreen.tap(rbox.x, rbox.y); await sleep(150);
  r = await g(() => ({ mode: __ASH.mode, err: 0 }));
  t.ok(r.mode === 'play', '点「换弹」按钮不报错、仍在 play', r.mode);
  await page.screenshot({ path: SHOTS + '/ui_v43_mobile_play.png' });
  await t.end([page]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
