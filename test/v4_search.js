/* v4.1 规则测试：
   1) 搜索容器：按一下 E 开始读条（不用按住）；移动 / 其他操作会打断
   2) 容器物品未搜索 = 黑色虚影；读条后揭示；揭示后再点才拿走；全部搜刮自动逐件搜完拿空
   3) 主界面底栏「避难所」按钮回来了，点了进避难所（v4.3 起是地下室实景，不再是仓库页）
   4) 主界面「进入灰域」没武器时不再提示也不跳角色页（直接出击）
*/
const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg, extra === undefined ? '' : JSON.stringify(extra)); } };

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 810 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') { const l = m.location(); errs.push(m.text() + ' @' + (l.url || '').slice(-60) + ':' + (l.lineNumber || '')); } });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  const waitFor = async (fn, ms = 12000, step = 120) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      let v = false;
      try { v = await page.evaluate(fn); } catch (e) { }
      if (v) return v;
      await sleep(step);
    }
    return false;
  };
  await page.goto(URL, { waitUntil: 'load' }); await sleep(900);
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'load' }); await sleep(900);

  // 1) 「避难所」按钮回来了：主界面底栏
  const home0 = await page.evaluate(() => { const b = document.querySelector('#tbHome'); if (!b) return null; const r = b.getBoundingClientRect(); return { txt: b.textContent, w: r.width, h: r.height, vis: r.width > 0 && getComputedStyle(b).display !== 'none', dis: b.disabled || b.classList.contains('disabled') || getComputedStyle(b).pointerEvents === 'none' }; });
  ok(!!home0 && home0.vis && home0.txt.includes('避难所') && home0.dis, '主界面底栏左侧「避难所」按钮暂时不可点', home0);
  const sh0 = await page.evaluate(() => { const b = document.querySelector('#btnShelter'); return b ? { txt: b.textContent, vis: !!b.offsetParent } : null; });
  ok(!!sh0 && sh0.vis && sh0.txt.includes('避难所'), '主界面菜单里也有「避难所」按钮', sh0);
  await page.click('#btnShelter'); await sleep(500);
  ok(await page.evaluate(() => __ASH.mode) === 'shelter', '点菜单「避难所」→ 进入避难所（地下室实景，可自由行动）', await page.evaluate(() => __ASH.mode));
  // 回主界面
  await page.evaluate(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); __ASH.showTitle(); }); await sleep(300);
  ok(await page.evaluate(() => __ASH.mode) === 'title', 'showTitle 回到主界面');

  // 2) 出击（带着初始装备）→ 放一个测试容器在脚边
  await page.evaluate(() => __ASH.startRaid());
  await waitFor(() => __ASH.mode === 'play' && !!__ASH.player(), 8000);
  await sleep(800);
  const box = await page.evaluate(() => {
    const p = __ASH.player();
    const c = { kind: 'crate', name: '测试箱', x: p.x + 10, y: p.y + 10, sortY: p.y + 10, items: [{ id: 'bandage', count: 1 }, { id: 'rifle', count: 1 }, { id: 'water', count: 1 }] };
    __ASH.raid.containers.push(c); window.__c = c;
    return { x: c.x, y: c.y };
  });
  await sleep(500);
  const pr = await page.evaluate(() => ({ txt: document.querySelector('#promptText').textContent, key: document.querySelector('#promptKey').textContent, hidden: document.querySelector('#prompt').classList.contains('hidden') }));
  ok(!pr.hidden && pr.txt.includes('搜索 测试箱') && pr.key === 'E', '靠近容器提示「E 搜索 测试箱」', pr);

  // 按下 E 一次并马上松开 → 读条照常推进 → 打开
  await page.keyboard.press('KeyE');
  const opened = await waitFor(() => __ASH.mode === 'loot', 10000);
  ok(opened, '按一下 E（不用按住）读条完成后自动打开容器', { box });

  // 3) 刚打开：全是黑色虚影
  await sleep(250);
  const unk = await page.evaluate(() => ({
    n: __c.items.length, unk: document.querySelectorAll('#lootItems .litem.unknown').length,
    sil: document.querySelectorAll('#lootItems .litem.unknown .li-sil img').length,
    anyKnown: __c.items.some(i => i.known), label: document.querySelector('#btnTakeAll').textContent,
    name: document.querySelector('#lootItems .litem.unknown .li-name').textContent
  }));
  ok(unk.unk === 3 && unk.sil === 3 && !unk.anyKnown && unk.name.includes('未知'), '刚打开容器：3 件物品全是黑色虚影（未知物资），没有已知物品', unk);
  ok(unk.label.includes('全部搜刮'), '有未搜索物品时按钮是「全部搜刮」', unk.label);
  await page.screenshot({ path: path.join(SHOTS, '220-v4-silhouette.png') });

  // 4) 点虚影 → 读条 → 只揭示不拿走；再点已揭示的 → 直接拿走
  await page.evaluate(() => { document.querySelector('#lootItems .litem').click(); });
  await sleep(200);
  const busy1 = await page.evaluate(() => !!__ASH.lootBusy);
  ok(busy1, '点虚影开始读条', { busy1 });
  await page.screenshot({ path: path.join(SHOTS, '221-v4-searching.png') });
  await waitFor(() => !__ASH.lootBusy, 8000);
  const rev = await page.evaluate(() => ({ n: __c.items.length, known: __c.items.map(i => !!i.known), unkDom: document.querySelectorAll('#lootItems .litem.unknown').length }));
  ok(rev.n === 3 && rev.known.some(Boolean) && rev.unkDom === 2, '读条结束只揭示（物品仍在容器里，虚影 2 个）', rev);
  await page.screenshot({ path: path.join(SHOTS, '222-v4-revealed.png') });
  await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#lootItems .litem')).find(x => !x.classList.contains('unknown')); if (b) b.click(); });
  await sleep(300);
  const took = await page.evaluate(() => ({ n: __c.items.length, busy: !!__ASH.lootBusy }));
  ok(took.n === 2 && !took.busy, '已揭示的物品再点一下直接拿走（不再读条）', took);

  // 5) 「全部搜刮」只把未知物资逐个读条揭示，不往背包里塞
  await page.click('#btnTakeAll');
  await sleep(300);
  const autoOn = await page.evaluate(() => ({ auto: __ASH.lootAuto, busy: !!__ASH.lootBusy }));
  ok(autoOn.auto || autoOn.busy, '点「全部搜刮」进入自动队列', autoOn);
  const allKnown = await waitFor(() => { const lc = __ASH.raid.containers.find(c => c === window.__c); return !!lc && lc.items.every(i => i.known) && !__ASH.lootBusy && !__ASH.lootAuto; }, 25000);
  const after = await page.evaluate(() => ({ n: __c.items.length, auto: __ASH.lootAuto, busy: !!__ASH.lootBusy, carried: __ASH.carrAll(__ASH.player()).map(i => i.id) }));
  ok(allKnown && after.n === 2 && !after.auto, '「全部搜刮」把剩余未知物资逐个揭示，但没有塞进背包', after);
  // 揭示后逐件点一下拿走
  for (let k = 0; k < 2; k++) { await page.evaluate(() => { const b = document.querySelector('#lootItems .litem'); if (b) b.click(); }); await sleep(250); }
  const emptied = await page.evaluate(() => ({ n: __c.items.length, busy: !!__ASH.lootBusy }));
  ok(emptied.n === 0 && !emptied.busy, '揭示后的物资逐件点一下拿空测试箱', emptied);

  // 6) 关闭搜刮界面
  await page.keyboard.press('Escape'); await sleep(300);
  ok(await page.evaluate(() => __ASH.mode) === 'play', 'Escape 回到对局');

  // 7) 搜索被移动打断：按一下 E 开始 → 一移动立即取消 → 等 1.2s 也不会打开
  await page.evaluate(() => { const p = __ASH.player(); __c.x = p.x + 10; __c.y = p.y + 10; __c.items = [{ id: 'bandage', count: 1 }]; });
  await sleep(500);
  await page.keyboard.press('KeyE');
  const started = await waitFor(() => __ASH.raid.searchTarget && __ASH.raid.searchT > 0.02, 4000);
  ok(!!started, '按 E 后搜索读条开始（searchT > 0）', await page.evaluate(() => ({ t: __ASH.raid.searchT, on: !!__ASH.raid.searchTarget })));
  await page.keyboard.down('KeyD'); await sleep(450); await page.keyboard.up('KeyD');
  const intr = await page.evaluate(() => ({ on: !!__ASH.raid.searchTarget, t: __ASH.raid.searchT, mode: __ASH.mode }));
  ok(!intr.on && intr.t === 0 && intr.mode === 'play', '读条中移动 → 立即打断（searchTarget 清空、searchT=0）', intr);
  await sleep(1400);
  ok(await page.evaluate(() => __ASH.mode) === 'play', '被打断后即使再等 1.4 秒也不会自动打开容器');

  // 8) 搜索被其他操作打断：按 E 开始 → 按 2 切枪 → 取消
  await page.evaluate(() => { const p = __ASH.player(); __c.x = p.x + 10; __c.y = p.y + 10; });
  await sleep(500);
  await page.keyboard.press('KeyE');
  const started2 = await waitFor(() => __ASH.raid.searchTarget && __ASH.raid.searchT > 0.02, 4000);
  ok(!!started2, '再次按 E 开始读条', await page.evaluate(() => ({ t: __ASH.raid.searchT })));
  await page.keyboard.press('Digit2'); await sleep(250);
  const intr2 = await page.evaluate(() => ({ on: !!__ASH.raid.searchTarget, t: __ASH.raid.searchT, mode: __ASH.mode }));
  ok(!intr2.on && intr2.t === 0 && intr2.mode === 'play', '读条中按 2 切武器 → 打断搜索', intr2);
  await sleep(1200);
  ok(await page.evaluate(() => __ASH.mode) === 'play', '切枪打断后容器不会自动打开');

  // 9) 开火也会打断：贴回容器旁，按 E → 短按左键开火 → 取消
  const px = await page.evaluate(() => { const p = __ASH.player(); const w = p.weapons[p.active]; return { x: p.x, y: p.y, ok: !!(w && w.mag > 0) }; });
  if (px.ok) {
    await page.keyboard.press('KeyE');
    const started3 = await waitFor(() => __ASH.raid.searchTarget && __ASH.raid.searchT > 0.02, 4000);
    await page.mouse.move(1000, 300); await page.mouse.down(); await sleep(260); await page.mouse.up(); await sleep(200);
    const intr3 = await page.evaluate(() => ({ on: !!__ASH.raid.searchTarget, t: __ASH.raid.searchT, mode: __ASH.mode }));
    ok(!!started3 && !intr3.on && intr3.t === 0, '读条中开火 → 打断搜索', { started3, intr3 });
    await sleep(1000);
    ok(await page.evaluate(() => __ASH.mode) === 'play', '开火打断后容器不会自动打开');
  } else console.log('SKIP 开火打断（当前武器没弹药）');

  // 10) 无武器点主界面「进入灰域」：不再提示、不跳角色页，直接开始对局
  await page.evaluate(() => {
    const e = __ASH.meta.inv.equip; e.weapon1 = null; e.weapon2 = null; e.sidearm = null; e.melee = null;
    __ASH.saveMeta(); __ASH.showTitle();
  }); await sleep(300);
  const tb = await page.evaluate(() => document.querySelector('#toasts').textContent);
  await page.evaluate(() => { const t = document.querySelector('#toasts'); t.innerHTML = ''; });
  await page.click('#btnStart');
  await sleep(700);
  const nw = await page.evaluate(() => ({ mode: __ASH.mode, char: !document.querySelector('#screenChar').classList.contains('hidden'), toasts: document.querySelector('#toasts').textContent, weapons: __ASH.player() ? __ASH.player().weapons.map(w => w ? w.def.id : null) : null }));
  ok(nw.mode === 'play' && !nw.char && !nw.toasts.includes('至少需要一把武器'), '没武器时点主界面「进入灰域」：不提示、不跳角色页，直接进对局', nw);

  ok(errs.length === 0, '控制台无报错', errs.slice(0, 5));
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
