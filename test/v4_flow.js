/* v4 端到端流程：教程跳过 → 角色页绑补给 → 出击 → 搜索容器(按住E) → 搜刮读条 → 撤离 → 商人 → 移动端 */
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
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  const waitFor = async (fn, ms = 12000, step = 150) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      let v = false;
      try { v = await page.evaluate(fn); } catch (e) { }
      if (v) return v;
      await sleep(step);
    }
    return false;
  };
  await page.goto(URL + '?t=12:00&w=clear', { waitUntil: 'load' }); await sleep(600);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await sleep(800);

  // 1 主界面 → 教程
  await page.click('#btnStart'); await sleep(500);
  ok(await page.evaluate(() => __ASH.mode) === 'play', '主界面「进入灰域」→ 新手教程对局');
  await page.click('#btnTutSkip'); await sleep(700);
  ok(await page.evaluate(() => __ASH.mode) === 'char', '跳过教程 → 角色页（不是仓库页）');

  // 2 把弹药与绷带放进快捷栏 5、6（现在是拖到下方快捷栏；测试直接调用同一函数）
  await page.evaluate(() => { __ASH.bindAdd('ammo9', 4); __ASH.bindAdd('bandage', 5); __ASH.renderCharScreen(); });
  await sleep(150);
  const bnd = await page.evaluate(() => __ASH.meta.bind.slice());
  ok(bnd[4] === 'ammo9' && bnd[5] === 'bandage', '快捷栏：5=9mm 弹药，6=绷带', bnd);
  await page.screenshot({ path: path.join(SHOTS, '213-v4-flow-char.png') });

  // 3 出击
  await page.click('#chDeploy'); await sleep(900);
  const rs = await page.evaluate(() => ({ mode: __ASH.mode, carried: __ASH.carrAll(__ASH.player()).map(i => i.id + ':' + i.count), zones: __ASH.raid.zones.map(z => z.name), hp: Math.round(__ASH.player().hp) }));
  ok(rs.mode === 'play' && rs.carried.some(x => x.startsWith('ammo9')) && rs.carried.some(x => x.startsWith('bandage')), '角色页「进入灰域」直接出击，带着绑定的补给', rs);

  // 4 移动 + 射击
  let moved = 0, tried = [];
  for (const key of ['KeyD', 'KeyW', 'KeyA', 'KeyS']) {
    const p0 = await page.evaluate(() => ({ x: __ASH.player().x, y: __ASH.player().y }));
    await page.keyboard.down(key); await sleep(500); await page.keyboard.up(key);
    const p1 = await page.evaluate(() => ({ x: __ASH.player().x, y: __ASH.player().y }));
    const d = Math.hypot(p1.x - p0.x, p1.y - p0.y); moved = Math.max(moved, d); tried.push(key + ':' + Math.round(d));
  }
  ok(moved > 5, 'WASD 移动正常（至少一个方向能走，出生点旁边可能有障碍）', tried);
  const mag0 = await page.evaluate(() => { const p = __ASH.player(); return p.weapons[p.active].mag; });
  await page.mouse.move(900, 250); await page.mouse.down(); await sleep(700); await page.mouse.up(); await sleep(100);
  const mag1 = await page.evaluate(() => { const p = __ASH.player(); return p.weapons[p.active].mag; });
  ok(mag1 < mag0, '鼠标瞄准开火消耗弹匣', { mag0, mag1 });

  // 5 跳到最近的装有物资的容器 → 按一下 E 开始读条 0.8s 打开（不需要按住）
  const box = await page.evaluate(() => {
    const p = __ASH.player();
    let best = null, bd = 1e9;
    for (const c of __ASH.raid.containers) { if (!c.items || !c.items.length) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    // 在容器外沿找一个「站得住 + 30px 内」的落脚点（容器可能在屋里，写死偏移会落进墙里被挤走）
    let px = best.x + 10, py = best.y + 14, found = false;
    for (const [dx, dy] of [[0, 16], [0, -16], [16, 0], [-16, 0], [12, 12], [-12, 12], [12, -12], [-12, -12], [0, 20], [20, 0], [-20, 0], [0, -20]]) {
      const x = best.x + dx, y = best.y + dy;
      if (Math.hypot(x - best.x, y - best.y) < 28 && __ASH.spawnFree(x, y)) { px = x; py = y; found = true; break; }
    }
    __ASH.teleport(px, py);
    return { name: best.name, x: best.x, y: best.y, n: best.items.length, px, py, found };
  });
  await sleep(300);
  const pr = await page.evaluate(() => ({ txt: document.querySelector('#promptText').textContent, hidden: document.querySelector('#prompt').classList.contains('hidden') }));
  ok(!pr.hidden && pr.txt.includes('搜索'), '靠近容器出现「搜索」提示', pr);
  await page.keyboard.press('KeyE');
  const opened = await waitFor(() => __ASH.mode === 'loot', 10000);
  ok(opened, '按一下 E 开始读条，读完自动进入搜刮界面（不需要按住）', { box });
  await sleep(300);
  const unknownBefore = await page.evaluate(() => ({ unk: document.querySelectorAll('#lootItems .litem.unknown').length, n: document.querySelectorAll('#lootItems .litem').length, label: document.querySelector('#btnTakeAll').textContent }));
  ok(unknownBefore.n > 0 && unknownBefore.unk === unknownBefore.n && unknownBefore.label.includes('全部搜刮'), '刚打开时容器里全是黑色虚影，按钮是「全部搜刮」', unknownBefore);
  await page.screenshot({ path: path.join(SHOTS, '214-v4-flow-loot.png') });
  // 点第一件虚影 → 读条 → 只揭示，不拿走
  await page.evaluate(() => { const b = document.querySelector('#lootItems .litem'); if (b) b.click(); });
  await sleep(200);
  const busy = await page.evaluate(() => !!__ASH.lootBusy);
  ok(busy, '点击虚影物品开始读条搜索（lootBusy 生效）', { busy });
  await waitFor(() => !__ASH.lootBusy, 8000);
  const revealed = await page.evaluate(() => ({ n: document.querySelectorAll('#lootItems .litem').length, unk: document.querySelectorAll('#lootItems .litem.unknown').length }));
  ok(revealed.n === unknownBefore.n && revealed.unk === unknownBefore.unk - 1, '读条结束只揭示（物品还在容器里，虚影少了一个）', revealed);
  // 再点已揭示的那件 → 直接拿走
  await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#lootItems .litem')).find(x => !x.classList.contains('unknown')); if (b) b.click(); });
  await sleep(300);
  const after = await page.evaluate(() => ({ items: document.querySelectorAll('#lootItems .litem').length, busy: !!__ASH.lootBusy }));
  ok(after.items === unknownBefore.n - 1 && !after.busy, '揭示后再点一下直接拿走（不再读条），容器物资减少', { before: unknownBefore.n, after });
  await page.keyboard.press('Escape'); await sleep(300);
  ok(await page.evaluate(() => __ASH.mode) === 'play', 'Escape 关闭搜刮界面回到对局');

  // 6 撤离
  const z = await page.evaluate(() => { const z = __ASH.raid.zones[0]; __ASH.teleport(z.cx, z.cy); return { id: z.id, name: z.name }; });
  await sleep(400);
  await page.keyboard.down('KeyE');
  const res = await waitFor(() => __ASH.mode === 'result', 30000);
  await page.keyboard.up('KeyE');
  ok(res, '站进撤离点按住 E 直到撤离成功', z);
  await sleep(400);
  await page.screenshot({ path: path.join(SHOTS, '215-v4-flow-result.png') });
  const rtxt = await page.evaluate(() => ({ title: document.querySelector('#resultTitle').textContent, btn: document.querySelector('#btnAgain').textContent, campHidden: document.querySelector('#btnCamp').classList.contains('hidden') }));
  ok(rtxt.title.includes('撤离成功') && rtxt.campHidden, '结算：撤离成功，按钮为「返回仓库」', rtxt);
  await page.click('#btnAgain'); await sleep(600);
  ok(await page.evaluate(() => __ASH.mode) === 'char', '结算后回到角色页', await page.evaluate(() => __ASH.mode));

  // 7 商人买一件
  const money0 = await page.evaluate(() => __ASH.meta.money);
  await page.evaluate(() => document.querySelector('#chTrade').click()); await sleep(500);
  const tm = await page.evaluate(() => __ASH.mode);
  const bought = await page.evaluate(() => { const b = document.querySelector('[data-buy]'); if (!b) return false; b.click(); return true; });
  await sleep(300);
  const money1 = await page.evaluate(() => __ASH.meta.money);
  ok(tm === 'trade' && bought && money1 < money0, '角色页「商人」→ 交易页可购买（现金减少）', { tm, bought, money0, money1 });
  await page.evaluate(() => { const b = document.querySelector('#ttBack'); if (b) b.click(); }); await sleep(400);

  // 8 移动端 844x390
  const p2 = await browser.newPage();
  await p2.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs2 = [];
  p2.on('pageerror', e => errs2.push(e.message));
  await p2.goto(URL + '?t=12:00&w=clear', { waitUntil: 'load' }); await sleep(700);
  const mob = await p2.evaluate(() => ({ mode: __ASH.mode, sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight }));
  ok(mob.mode === 'title' && mob.sw <= mob.iw + 2 && mob.sh <= mob.ih + 2, '移动端 844×390：进主界面无横向/纵向溢出', mob);
  await p2.screenshot({ path: path.join(SHOTS, '216-v4-flow-mobile-title.png') });
  await p2.evaluate(() => { const b = [...document.querySelectorAll('#screenTitle button')].find(x => (x.textContent || '').includes('角色')); if (b) b.click(); }); await sleep(600);
  const mob2 = await p2.evaluate(() => ({ mode: __ASH.mode, sw: document.documentElement.scrollWidth, iw: innerWidth, overflow: [...document.querySelectorAll('#screenChar button')].filter(b => b.offsetParent).some(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth + 2 || r.bottom > innerHeight + 400; }) }));
  ok(mob2.mode === 'char', '移动端从主界面「角色」进入角色页', mob2);
  await p2.screenshot({ path: path.join(SHOTS, '217-v4-flow-mobile-char.png') });

  ok(errs.length === 0 && errs2.length === 0, '全程控制台无报错', { errs: errs.slice(0, 4), errs2: errs2.slice(0, 4) });
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
