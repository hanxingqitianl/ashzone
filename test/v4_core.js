/* v4 核心玩法：随机出生/撤离、快捷栏携带、阵营互打、装备掉落、搜索读条、手雷、角色页布局 */
const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg, extra === undefined ? '' : JSON.stringify(extra)); } };
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 810 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await page.goto(URL + '?t=12:00&w=clear', { waitUntil: 'load' }); await sleep(600);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await sleep(800);

  // 1. 启动进主页
  let s = await page.evaluate(() => ({
    mode: __ASH.mode,
    charHidden: document.querySelector('#screenChar').classList.contains('hidden'),
    titleHidden: document.querySelector('#screenTitle').classList.contains('hidden'),
    deployHidden: document.querySelector('#screenDeploy').classList.contains('hidden'),
    hasEar: !!__ASH.ITEMS.ear, earInStash: (__ASH.meta.inv.stash.items || []).filter(i => i.id === 'ear').length,
    knife: !!__ASH.ITEMS.knife, grenade: !!__ASH.ITEMS.grenade, knifeW: !!__ASH.WEAPONS.knife,
    slots: Object.keys(__ASH.meta.inv.equip), block: [...document.querySelectorAll('#tbFit [data-block]')].length
  }));
  ok(s.mode === 'title' && s.charHidden && !s.titleHidden, '启动 / 刷新进入主界面（不是角色页）', s);
  ok(s.deployHidden, '主界面不再弹「选择地点」');
  ok(!s.hasEar && s.earInStash === 0 && s.knife && s.grenade && s.knifeW, '物品表：没有耳机；新增砍刀、手雷与近战武器定义', s);
  ok(!s.slots.includes('ear') && s.slots.length === 9, '装备槽 9 件：两主武器/副武器/近战/头盔/面具/护甲/弹挂/背包', s.slots);

  // 2. 首次进入 → 新手教程 → 跳过后进角色页
  await page.click('#btnStart'); await sleep(500);
  const m1 = await page.evaluate(() => __ASH.mode);
  await page.click('#btnTutSkip'); await sleep(700);
  const m2 = await page.evaluate(() => __ASH.mode);
  ok(m1 === 'play' && m2 === 'char', '首次「进入灰域」跑教程；跳过教程后进角色页', { m1, m2 });

  // 3. 角色页布局
  const ch = await page.evaluate(() => {
    const q = s => document.querySelector(s);
    const slots = [...document.querySelectorAll('#chGear .cslot')].map(e => e.dataset.cslot);
    const tabs = [...document.querySelectorAll('#chTabs .ch-tab')].map(e => e.textContent.replace(/\s+/g, ' ').trim());
    const hot = [...document.querySelectorAll('#chHotbar [data-hotkey]')].map(e => e.dataset.hotkey + ':' + e.title);
    const g = q('#chGear').getBoundingClientRect(), pk = q('.ch-bags').getBoundingClientRect(), st = q('.ch-right').getBoundingClientRect();
    const sg = q('#chStashGrid');
    const colsN = (sg.style.gridTemplateColumns.match(/repeat\((\d+)/) || [0, 14])[1] * 1;
    const cell = sg ? (sg.getBoundingClientRect().width - (colsN - 1) * 2) / colsN : 0;
    const pocketCell = q('#cePocket .chg-cell');
    const deadThings = [...document.querySelectorAll('#screenChar .ch-tab')].map(t => t.textContent.trim());
    return {
      slots, tabs, hot, deadThings,
      order: { gear: Math.round(g.left), bags: Math.round(pk.left), stash: Math.round(st.left) },
      sizes: { gearW: Math.round(g.width), gearH: Math.round(g.height), pocketW: pocketCell ? Math.round(pocketCell.getBoundingClientRect().width) : 0, stashCell: Math.round(cell) },
      buttons: [...document.querySelectorAll('#screenChar button')].filter(b => b.offsetParent).map(b => (b.textContent || b.title).replace(/\s+/g, ' ').trim())
    };
  });
  ok(!ch.slots.some(x => ['ear', 'dog', 'armband', 'eyes', 'special', 'pistol'].includes(x)) && ch.slots.length === 9, '角色页左侧：9 个方形装备槽，无耳机/臂带/狗牌/眼部/手枪/特殊栏', ch.slots);
  ok(ch.tabs.length === 2 && !ch.tabs.some(t => t.includes('地图')), '角色页页签只剩 装备 / 任务（地图页签已删）', ch.tabs);
  ok(ch.hot.length === 10 && ch.hot[0].startsWith('0:') && ch.hot[3].includes('军工铲'), '快捷栏 0-9 十格：0/1=主武器，2=副武器，3=近战', ch.hot.slice(0, 5));
  ok(ch.order.gear < ch.order.bags && ch.order.bags < ch.order.stash, '布局：左侧装备 → 中间口袋/弹挂/背包 → 右侧仓库', ch.order);
  ok(ch.sizes.gearW === ch.sizes.gearH || Math.abs(ch.sizes.gearW - ch.sizes.gearH) < 4, '左侧装备栏为方形格子', ch.sizes);
  ok(ch.sizes.stashCell > 0 && ch.sizes.stashCell === ch.sizes.pocketW, '口袋格子与仓库格子同尺寸', ch.sizes);

  // 4. 快捷栏绑定（不自动带）
  const bind = await page.evaluate(() => {
    __ASH.stashAddItem('grenade', 1);
    const r = [__ASH.bindAdd('ammo9'), __ASH.bindAdd('bandage'), __ASH.bindAdd('grenade'), __ASH.bindAdd('water')];
    __ASH.renderCharScreen();
    return { r, bind: __ASH.meta.bind.slice(), stashAmmo: __ASH.stashCount('ammo9'), stashBiscuit: __ASH.stashCount('biscuit') };
  });
  ok(JSON.stringify(bind.r) === JSON.stringify([4, 5, 6, 7]), '绑定补给进 5-0 快捷栏（4/5/6/7 号）', bind);
  await page.screenshot({ path: path.join(SHOTS, '210-v4-char.png') });

  // 5. 出击：只带绑定物
  await page.click('#chDeploy'); await sleep(900);
  const raid = await page.evaluate(() => {
    const p = __ASH.player(), r = __ASH.raid;
    const conts = __ASH.carrConts(p).map(c => ({ kind: c.kind || c.label || '?', ids: c.items.map(i => i.id + 'x' + i.count) }));
    // 出生保护：用敌人的出生点(home)判断（它们之后会游荡，当前位置可能已走进 300px）
    const near = __ASH.enemies().filter(e => Math.hypot((e.home ? e.home.x : e.x) - p.x, (e.home ? e.home.y : e.y) - p.y) < 300).length;
    const hid = [__ASH.hiddenAt(p.x + 40, p.y), __ASH.hiddenAt(p.x + 420, p.y)];
    return {
      mode: __ASH.mode, pos: [Math.round(p.x), Math.round(p.y)], conts,
      zones: (r.zones || []).map(z => ({ id: z.id, name: z.name, d: Math.round(Math.hypot(z.cx - p.x, z.cy - p.y)) })),
      near, hid, wpn: p.weapons.map(w => w ? w.def.id : null), equip: __ASH.meta.inv.equip ? __ASH.meta.inv.equip.weapon1 && __ASH.meta.inv.equip.weapon1.id : null,
      spawnUniq: __ASH.raid.px + ',' + __ASH.raid.py
    };
  });
  const allCarried = raid.conts.flatMap(c => c.ids);
  const starterPocket = ['painkillerx1', 'biscuitx1', 'waterx1'];
  ok(raid.mode === 'play' && starterPocket.every(x => allCarried.includes(x)) && allCarried.includes('ammo762x60'), '出击带上初始配装：口袋 3 件（药/吃的/喝的）+ 弹挂一组 7.62 弹药', raid.conts);
  ok(allCarried.some(x => x.startsWith('ammo9')) && allCarried.some(x => x.startsWith('bandage')) && allCarried.some(x => x.startsWith('grenade')) && allCarried.some(x => x.startsWith('water')), '绑定的弹药/绷带/手雷/水被带入对局', allCarried);
  ok(raid.zones.length === 2 && raid.zones.every(z => z.d > 280), '随机 2 个撤离点，且都离出生点 280px 以上', raid.zones);
  ok(raid.near === 0 && raid.hid[0] === true && raid.hid[1] === false, '出生点 300px 内不刷任何 NPC / 行尸（hiddenAt 判定 + 敌人 home 都在 300px 外）', { near: raid.near, hid: raid.hid });
  ok(raid.spawnUniq !== '736,1290', '出生点是随机的（不是固定 736,1290）', raid.spawnUniq);
  await page.screenshot({ path: path.join(SHOTS, '211-v4-raid.png') });

  // 6. 纯函数：多次随机出生与撤离点始终满足条件
  const stats = await page.evaluate(() => {
    const miss = {}; const sp = []; let bad = 0;
    for (let i = 0; i < 60; i++) {
      const s = __ASH.chooseSpawn(); sp.push(s.x + ',' + s.y);
      const zs = __ASH.chooseExits(s.x, s.y);
      if (zs.length !== 2) bad++;
      for (const z of zs) { miss[z.id] = (miss[z.id] || 0) + 1; if (Math.hypot(z.cx - s.x, z.cy - s.y) <= 280) bad++; }
    }
    return { bad, miss, uniq: new Set(sp).size, exitDefs: __ASH.EXIT_DEFS.length, mm: __ASH.MM_NAMES.length };
  });
  ok(stats.bad === 0 && stats.uniq > 20, '60 次随机：出生点分布广，撤离点恒为 6 选 2 且不靠近出生点', stats);
  ok(stats.exitDefs === 6 && stats.mm === 5, '撤离点定义 6 处；小地图 5 个区域名', stats);

  // 7. 小地图全开：区域名一直画、不走哪亮哪（revealed 不参与绘制）
  const mm = await page.evaluate(() => {
    const c = document.getElementById('minimap'); const ctx = c.getContext('2d');
    const src = document.getElementById('minimap') ? 1 : 0;
    __ASH.raid.revealed.fill(0);
    __ASH.render(0.016);
    const img = ctx.getImageData(0, 0, c.width, c.height).data;
    let nonBlack = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 40) nonBlack++;
    return { nonBlack, total: img.length / 4 };
  });
  ok(mm.nonBlack > mm.total * 0.4, '小地图全开：revealed 清零也照样画出整张图和区域名', mm);

  // 8. 阵营互打：把一只行尸放到一个拾荒者身边
  await page.evaluate(() => {
    __ASH.teleport(736, 1290); // 玩家挪到南边，别让敌人把玩家当最近目标
    const es = __ASH.enemies();
    const s = es.find(e => e.team === 's' && e.alive && e.type === 'scav');
    const z = es.find(e => e.team === 'z' && e.alive);
    // 放到主路中间的空旷处，保证互相看得见（避免被树/墙挡住导致 flaky）
    const cx = 720, cy = 640;
    s.x = cx; s.y = cy; s.hp = s.maxHp; s.alert = true;
    z.x = cx + 26; z.y = cy; z.hp = z.maxHp; z.home = { x: z.x, y: z.y }; z.alert = true;
    window.__f = { s, z, sHp: s.hp, zHp: z.hp };
  });
  let fought = false;
  for (let i = 0; i < 30; i++) {
    await sleep(400);
    fought = await page.evaluate(() => !__f.s.alive || !__f.z.alive || __f.s.hp < __f.sHp || __f.z.hp < __f.zHp);
    if (fought) break;
  }
  const fr = await page.evaluate(() => ({ s: Math.round(__f.s.hp), z: Math.round(__f.z.hp), sa: __f.s.alive, za: __f.z.alive }));
  ok(fought, '敌对 NPC 与行尸互相交战（至少一方掉血或阵亡）', fr);

  // 9. 敌对 NPC 掉落身上装备 + 对应口径子弹
  const drop = await page.evaluate(() => {
    const es = __ASH.enemies();
    const e = es.find(x => x.team === 's' && x.alive && x.type !== 'gunner' && x.gear) || es.find(x => x.team === 's' && x.alive && x.gear);
    if (!e) return { none: true };
    const g = JSON.parse(JSON.stringify(e.gear));
    const wd = __ASH.WEAPONS[g.weapon];
    const am = __ASH.AMMO_ITEM[wd.ammo];
    __ASH.killEnemy(e, 0, 0, false);
    const c = __ASH.raid.containers[__ASH.raid.containers.length - 1];
    return { g, name: c.name, kind: c.kind, ids: c.items.map(i => i.id), wpnItem: wd.item, ammo: am };
  });
  ok(!drop.none && drop.kind === 'corpse' && drop.ids.includes(drop.wpnItem), '击杀敌对 NPC 的尸体会掉他手里那把枪', drop);
  ok(drop.ids.includes(drop.ammo), '尸体里还有对应口径的子弹', { ammo: drop.ammo, ids: drop.ids });

  // 10. 搜索读条：未搜索的物品先显示黑色虚影；点它读条（小件 0.8s，大件 1.2s）揭示，揭示后再点才拿走；且不会自动装备
  const box = await page.evaluate(() => {
    const p = __ASH.player();
    const c = { kind: 'crate', name: '测试箱', x: p.x, y: p.y, items: [{ id: 'bandage', count: 1 }, { id: 'rifle', count: 1 }] };
    __ASH.openLoot(c); __ASH.raid.containers.push(c); window.__c = c;
    return { mode: __ASH.mode, n: c.items.length };
  });
  ok(box.mode === 'loot', '打开容器进入搜刮界面', box);
  // 读条按游戏时间走（headless 低帧率时 dt 封顶 0.05，真实耗时可能更久）；记录 t 的轨迹
  const traceSearch = async () => {
    await page.evaluate(() => __ASH.takeContainerItem(0));
    const rec = { t0: Date.now() };
    for (let i = 0; i < 80; i++) {
      await sleep(100);
      const st = await page.evaluate(() => ({ busy: !!__ASH.lootBusy, t: __ASH.lootBusy ? __ASH.lootBusy.t : -1, dur: __ASH.lootBusy ? __ASH.lootBusy.dur : -1, n: __c.items.length, known: __c.items[0] ? !!__c.items[0].known : null }));
      if (rec.dur === undefined && st.dur > 0) rec.dur = st.dur;
      if (!st.busy) { rec.end = Date.now() - rec.t0; rec.n = st.n; rec.known = st.known; break; }
      rec.lastT = st.t;
    }
    return rec;
  };
  const unknownDom = await page.evaluate(() => ({ unk: document.querySelectorAll('#lootItems .litem.unknown').length, sil: document.querySelectorAll('#lootItems .litem.unknown .li-sil img').length, txt: document.querySelector('#lootItems').textContent.includes('未知物资') }));
  ok(unknownDom.unk === 2 && unknownDom.sil === 2 && unknownDom.txt, '未搜索的物资是黑色虚影（.litem.unknown + .li-sil img，显示未知物资）', unknownDom);
  const tr1 = await traceSearch();
  const b2 = await page.evaluate(() => ({ ids: __c.items.map(i => i.id), known: __c.items.map(i => !!i.known), unkDom: document.querySelectorAll('#lootItems .litem.unknown').length }));
  ok(Math.abs(tr1.dur - 0.8) < 0.01 && tr1.end >= 700, '小件搜索：读条 0.8 秒（游戏时间），读完只是揭示', tr1);
  ok(b2.known[0] === true && b2.ids.includes('bandage') && b2.ids.includes('rifle') && b2.unkDom === 1, '0.8 秒后绷带被揭示（还留在箱里，可以拿），步枪仍是虚影', b2);
  // 揭示后再点一下 → 直接拿走
  await page.evaluate(() => __ASH.takeContainerItem(0)); await sleep(200);
  const b2b = await page.evaluate(() => ({ ids: __c.items.map(i => i.id), busy: !!__ASH.lootBusy }));
  ok(!b2b.ids.includes('bandage') && b2b.ids.includes('rifle') && !b2b.busy, '揭示后再点一下直接拿走（不再读条），箱里剩步枪', b2b);
  // 大件 weapon
  const tr2 = await traceSearch();
  const big2 = await page.evaluate(() => ({ n: __c.items.length, known: __c.items.map(i => !!i.known), busy: !!__ASH.lootBusy }));
  ok(Math.abs(tr2.dur - 1.2) < 0.01 && tr2.end > tr1.end, '枪械等大件：读条 1.2 秒，比小件更久', { tr1end: tr1.end, tr2 });
  ok(big2.n === 1 && big2.known[0] === true && !big2.busy, '大件读完也只是揭示（步枪仍在箱里）', big2);
  await page.evaluate(() => __ASH.takeContainerItem(0)); await sleep(200);
  const big3 = await page.evaluate(() => ({ n: __c.items.length, w: __ASH.player().weapons.map(w => w ? w.def.id : null), carried: __ASH.carrAll(__ASH.player()).map(i => i.id) }));
  ok(big3.n === 0, '揭示后再点拿走进背包，箱子空了', big3);
  ok(big3.w[0] === 'akm' && !big3.w[1] && big3.carried.includes('rifle'), '捡到的枪不会自动装备（主武器槽还是 AKM，步枪在随身背包里）', big3);
  await page.screenshot({ path: path.join(SHOTS, '212-v4-loot.png') });
  await page.evaluate(() => __ASH.closeLoot()); await sleep(200);

  // 11. 手雷
  const gr = await page.evaluate(() => {
    const p = __ASH.player();
    // 找一只活的行尸放在手雷落点
    const e = __ASH.enemies().find(x => x.alive && x.team === 'z');
    const tx = p.x + Math.cos(p.aim) * 120, ty = p.y - 7 + Math.sin(p.aim) * 120;
    e.x = tx; e.y = ty + 7; e.home = { x: tx, y: ty + 7 }; e.wx = tx; e.wy = ty + 7; e.wanderT = 9; e.hp = e.maxHp; e.alert = false; e.loseT = 0; e.hitFlash = 0;
    e.attackCd = 5; window.__ge = e; window.__ghp = e.hp;
    const okThrow = __ASH.throwGrenade(p);
    return { okThrow, n: __ASH.raid.grenades.length, hp: e.hp };
  });
  let gr2 = null;
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    gr2 = await page.evaluate(() => ({ n: __ASH.raid.grenades.length, hp: Math.round(__ge.hp), alive: __ge.alive, k: __ASH.raid.kills }));
    if (gr2.n === 0) break;
  }
  ok(gr.okThrow && gr.n === 1 && gr2.n === 0 && (!gr2.alive || gr2.hp < gr.hp), 'F-1 手雷投出 → 1.4s 引信爆炸并伤害落点附近的敌人', { gr, gr2 });

  ok(errs.length === 0, '控制台无报错', errs.slice(0, 5));
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
