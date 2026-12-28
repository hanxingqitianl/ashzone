/* v4.3 避难所测试（地下藏身处）：
   1) 主界面「避难所」→ 地下室实景（6 间房 + 六设施 + 补给箱），DOM/模式切换正确
   2) 自由走动 / 墙体碰撞挡住 / 穿门进房 / 走到设施旁出提示并 E 交互
   3) 补给箱 → 升级 Lv0→Lv1（材料不足被拒）→ 数值生效（耐力上限/口袋/近战倍率/饱食水分上限/生命上限）
   4) 医疗处制作药品 / 厨房制作食物 / 休息室休息 / 对局结束 60% 状态恢复带入下一局
   5) 靶场自由射击（Lv1 练习弹免费 + 移动靶；Lv0 换弹从仓库扣弹）
   6) 存档持久化 + 旧存档 normalizeMeta 补齐 shelter 字段
*/
'use strict';
const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg, extra === undefined ? '' : JSON.stringify(extra).slice(0, 480)); } };

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 810 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  const ev = fn => page.evaluate(fn);
  const waitFor = async (fn, ms = 8000, step = 100) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { let v = false; try { v = await ev(fn); } catch (e) { } if (v) return v; await sleep(step); } return false; };
  const hold = async (code, ms) => { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(150); };

  await page.goto(URL, { waitUntil: 'load' }); await sleep(900);
  await ev(() => localStorage.clear()); await page.reload({ waitUntil: 'load' }); await sleep(900);
  await ev(() => { __ASH.meta.tutDone = true; __ASH.grantStarter(); __ASH.saveMeta(); });

  // 0) 数据：新物品 / 商人货架 / 配方表
  const data = await ev(() => {
    const I = __ASH.ITEMS;
    const ids = ['cleanwater','rawmeat','veg','vegsoup','jerky','stew','ration','herb_salve','fieldmed','adrenaline','cloth','tape','wood','parts','herb','chem','powder'];
    const miss = ids.filter(id => !I[id]);
    const kinds = ids.map(id => I[id] && I[id].kind);
    const tr = id => (__ASH.TRADERS.find(t => t.id === id) || { stock: [] }).stock.map(s => s.id);
    const stock = tr('prapor').concat(tr('therapist'));
    return { miss: miss, kinds: kinds, hasStock: ['cloth','wood','tape','parts','herb','chem'].every(x => stock.includes(x)), recs: __ASH.SHELTER_RECIPES.length, facIds: __ASH.SHELTER_FAC_IDS, crate: Object.keys(__ASH.SHELTER_CRATE_COST).length };
  });
  ok(data.miss.length === 0, '物品表新增 17 个食物/药品/材料', data.miss);
  ok(data.kinds.filter(k => k === 'material').length === 7, '材料 7 种：布料/胶带/木板/零件/药材/化学药剂/火药', data.kinds);
  ok(data.hasStock, '商人货架有材料可买（prapor + therapist）', data.hasStock);
  ok(data.recs === 11 && data.facIds.length === 6 && data.crate === 8, '六间设施（含仓库）+ 11 条配方 + 补给箱 8 种材料', data);

  // 1) 主界面 → 避难所
  await page.click('#btnShelter'); await sleep(500);
  const s1 = await ev(() => ({ mode: __ASH.mode, hud: !document.querySelector('#shelterHud').classList.contains('hidden'), title: document.querySelector('#screenTitle').classList.contains('hidden'), shMode: document.body.classList.contains('sh-mode'), gh: document.querySelector('#hud').classList.contains('hidden'), chips: document.querySelectorAll('#shChips .sh-chip').length, chipTxt: document.querySelector('#shChips').textContent, rooms: __ASH.SH_ROOMS.length, facts: __ASH.SHELTER_FAC_IDS.map(id => __ASH.shLv(id)).join(',') }));
  ok(s1.mode === 'shelter' && s1.hud && s1.shMode && s1.title && s1.gh, '点「避难所」→ mode=shelter，地下室 HUD 出现 / 主界面收起', s1);
  ok(s1.chips === 7 && s1.chipTxt.includes('健身室') && s1.chipTxt.includes('靶场') && s1.chipTxt.includes('仓库') && s1.chipTxt.includes('补给箱') && s1.chipTxt.includes('Lv0'), '胶囊条：健身房/靶场/休息室/医疗处/厨房/仓库/补给箱，初始全 Lv0', s1.chipTxt);
  ok(s1.rooms === 6 && s1.facts === '0,0,0,0,0,0', '地下室 6 间房（休息室/健身室/靶场/厨房/医疗处/入口大厅），设施初始 0 级', s1);

  // 2) 自由走动 / 碰撞 / 穿门
  const p0 = await ev(() => ({ x: __ASH.shState.x, y: __ASH.shState.y }));
  await hold('KeyD', 420);
  const p1 = await ev(() => ({ x: __ASH.shState.x, y: __ASH.shState.y, room: __ASH.shState.moving }));
  ok(p1.x - p0.x > 15, 'WASD 在走廊里自由走动（按 D 右移）', { p0: p0, p1: p1 });
  await ev(() => { __ASH.shSetPos(30, 170); });
  await hold('KeyA', 520);
  const p2 = await ev(() => ({ x: __ASH.shState.x, y: __ASH.shState.y }));
  ok(p2.x >= 26.5 && p2.x <= 30.5, '撞墙被挡（左墙 x=27 处停下，不会穿墙）', p2);
  await ev(() => { __ASH.shSetPos(86, 170); });
  await hold('KeyW', 780);
  const p3 = await ev(() => ({ x: __ASH.shState.x, y: __ASH.shState.y }));
  ok(p3.y < 135, '能从走廊穿过休息室的门走进去', p3);

  // 3) 设施旁提示 + E 开面板
  await ev(() => { __ASH.shSetPos(262, 134); }); await sleep(220);
  const pr = await ev(() => { const s = __ASH.shState; const e = document.querySelector('#shPrompt'); return { near: s.near && s.near.id, hidden: e.classList.contains('hidden'), txt: document.querySelector('#shPromptText').textContent }; });
  ok(pr.near === 'fac:gym' && !pr.hidden && pr.txt.includes('健身室'), '走到健身室门口 → 提示「E 查看 健身室」', pr);
  await page.keyboard.press('KeyE'); await sleep(220);
  const pn = await ev(() => ({ panel: __ASH.shState.panel, wrap: !document.querySelector('#shPanelWrap').classList.contains('hidden'), openCls: document.body.classList.contains('sh-panel-open'), html: document.querySelector('#shPanel').innerHTML }));
  ok(pn.panel === 'gym' && pn.wrap && pn.openCls && pn.html.includes('升级 · Lv1') && pn.html.includes('disabled'), '按 E 打开健身室面板：Lv0 效果 + 「升级 Lv1」按钮（材料不够时禁用）', { panel: pn.panel, wrap: pn.wrap });
  await page.keyboard.press('Escape'); await sleep(180);
  const pc = await ev(() => ({ panel: __ASH.shState.panel, wrap: document.querySelector('#shPanelWrap').classList.contains('hidden'), mode: __ASH.mode }));
  ok(pc.panel === null && pc.wrap && pc.mode === 'shelter', 'Esc 只关面板，不退出避难所', pc);

  // 4) 补给箱 → 升级健身室
  const cr1 = await ev(() => { const r1 = __ASH.shClaimCrate(); const cnt = { cloth: __ASH.stashCount('cloth'), tape: __ASH.stashCount('tape'), wood: __ASH.stashCount('wood'), parts: __ASH.stashCount('parts'), herb: __ASH.stashCount('herb'), chem: __ASH.stashCount('chem'), rawmeat: __ASH.stashCount('rawmeat'), veg: __ASH.stashCount('veg') }; const r2 = __ASH.shClaimCrate(); return { r1: r1, cnt: cnt, r2: r2 }; });
  ok(cr1.r1 === true && cr1.cnt.cloth === 4 && cr1.cnt.tape === 2 && cr1.cnt.wood === 3 && cr1.cnt.parts === 2 && cr1.cnt.herb === 2 && cr1.cnt.chem === 1 && cr1.cnt.rawmeat === 2 && cr1.cnt.veg === 2, '补给箱一次性发 8 种材料进仓库', cr1.cnt);
  ok(cr1.r2 === false, '补给箱领过就不能再领', cr1.r2);
  const up0 = await ev(() => ({ ok: __ASH.shUpgrade('gym'), lv: __ASH.shLv('gym'), msg: document.querySelector('#shMsg').textContent }));
  ok(up0.ok === false && up0.lv === 0 && up0.msg.includes('材料不够'), '材料不够时升级被拒并提示差什么（健身室缺 scrap）', up0);
  const up1 = await ev(() => { __ASH.stashAddItem('scrap', 4); const r = __ASH.shUpgrade('gym'); return { r: r, lv: __ASH.shLv('gym'), wood: __ASH.stashCount('wood'), tape: __ASH.stashCount('tape'), scrap: __ASH.stashCount('scrap'), mods: __ASH.shelterMods(), chips: document.querySelector('#shChips').textContent }; });
  ok(up1.r === true && up1.lv === 1 && up1.wood === 1 && up1.tape === 0 && up1.scrap === 0, '凑齐 布料/木板/胶带 → 健身室升 Lv1，材料从仓库扣掉', up1);
  ok(up1.mods.maxStamina === 125 && up1.mods.meleeMult === 1.3 && up1.mods.pocketExtra === 1 && up1.mods.bpExtra === 1, '健身室 Lv1 加成：耐力上限 125 / 近战 ×1.3 / 口袋 +1 列 / 背包 +1×1', { maxStamina: up1.mods.maxStamina, meleeMult: up1.mods.meleeMult, pocketExtra: up1.mods.pocketExtra, bpExtra: up1.mods.bpExtra });
  ok(up1.chips.includes('Lv1'), '设施胶囊条同步显示 Lv1', up1.chips);
  const upDup = await ev(() => ({ r: __ASH.shUpgrade('gym'), msg: document.querySelector('#shMsg').textContent }));
  ok(upDup.r === false && upDup.msg.includes('已经是 Lv1'), '已经 Lv1 的设施不能再升', upDup);
  const pn2 = await ev(() => { __ASH.openShPanel('gym'); const h = document.querySelector('#shPanel').innerHTML; __ASH.closeShPanel(); return h; });
  ok(pn2.includes('已升到 Lv1') && pn2.includes('耐力上限 125') && pn2.includes('近战伤害 +30%'), '升到 Lv1 后面板显示满级与效果说明', pn2.length);

  // 5) 玩家数值生效（出击）
  await ev(() => { __ASH.closeShelter(true); }); await sleep(250);
  await ev(() => { __ASH.startRaid(); });
  await waitFor(() => __ASH.mode === 'play' && !!__ASH.player(), 8000); await sleep(300);
  const pl1 = await ev(() => { const p = __ASH.player(); return { maxStamina: p.maxStamina, pocketCols: p.pockets.cols, melee: p.meleeMult, maxHp: p.maxHp, stamina: p.stamina }; });
  ok(pl1.maxStamina === 125 && pl1.pocketCols === 5 && pl1.melee === 1.3, '出击时玩家带上健身室加成：耐力上限 125 / 口袋 5 列 / 近战倍率 1.3', pl1);
  await ev(() => { __ASH.endRaid('extracted', null); }); await sleep(300);
  await ev(() => { __ASH.showTitle(); }); await sleep(200);
  await ev(() => { __ASH.showShelter(); }); await sleep(350);

  // 6) 厨房 / 医疗处 / 休息室 升级 + 制作
  const k1 = await ev(() => { __ASH.stashAddItem('scrap', 3); __ASH.stashAddItem('wood', 3); __ASH.stashAddItem('tape', 2); __ASH.stashAddItem('parts', 2); const r = __ASH.shUpgrade('kitchen'); const m = __ASH.shelterMods(); return { r: r, lv: __ASH.shLv('kitchen'), foodCap: m.foodCap, waterCap: m.waterCap }; });
  ok(k1.r === true && k1.lv === 1 && k1.foodCap === 115 && k1.waterCap === 115, '厨房升 Lv1 → 饱食/水分上限 115', k1);
  const k2 = await ev(() => { const w0 = __ASH.stashCount('water'), d0 = __ASH.stashCount('wood'); __ASH.stashAddItem('water', 1); __ASH.stashAddItem('wood', 1); const r = __ASH.shCraft('r_cleanwater'); return { r: r, cw: __ASH.stashCount('cleanwater'), water: __ASH.stashCount('water'), wood: __ASH.stashCount('wood'), w0: w0, d0: d0 }; });
  ok(k2.r === true && k2.cw === 1 && k2.water === k2.w0 && k2.wood === k2.d0, '厨房制作：1 水 + 1 木板 → 蒸馏水（材料各扣 1、成品进仓库）', k2);
  const k3 = await ev(() => { const r = __ASH.shCraft('r_ration'); const hav = __ASH.stashCount('ration'); return { r: r, hav: hav }; });
  ok(k3.r === false && k3.hav === 0, '缺材料的配方做不出来（口粮）', k3);
  const m0 = await ev(() => { const r = __ASH.shCraft('r_medkit'); return { r: r, msg: document.querySelector('#shMsg').textContent }; });
  ok(m0.r === false && m0.msg.includes('医疗处'), '医疗处 Lv0 时急救包没解锁', m0);
  const m1 = await ev(() => { __ASH.stashAddItem('chem', 3); __ASH.stashAddItem('herb', 3); __ASH.stashAddItem('electronics', 1); __ASH.stashAddItem('parts', 1); const r = __ASH.shUpgrade('medbay'); return { r: r, lv: __ASH.shLv('medbay') }; });
  ok(m1.r === true && m1.lv === 1, '医疗处升 Lv1（化学药剂 3 / 药材 3 / 电子元件 1 / 零件 1）', m1);
  const m2 = await ev(() => { __ASH.stashAddItem('chem', 1); __ASH.stashAddItem('herb', 2); const r = __ASH.shCraft('r_adrenaline'); return { r: r, ad: __ASH.stashCount('adrenaline') }; });
  ok(m2.r === true && m2.ad === 1, '医疗处 Lv1 制作兴奋剂（化学药剂 1 + 药材 2）', m2);
  const l1 = await ev(() => { __ASH.stashAddItem('cloth', 4); __ASH.stashAddItem('wood', 3); __ASH.stashAddItem('tape', 2); const r = __ASH.shUpgrade('lounge'); const m = __ASH.shelterMods(); return { r: r, lv: __ASH.shLv('lounge'), maxHp: m.maxHp, rec: m.recovery }; });
  ok(l1.r === true && l1.lv === 1 && l1.maxHp === 120 && l1.rec === 0.6, '休息室升 Lv1 → 生命上限 120 / 对局结束恢复 60%', l1);
  const rest = await ev(() => { __ASH.shelter.cond = { hp: 0.2, food: 0.2, water: 0.2 }; const r = __ASH.shRest(); return { r: r, cond: __ASH.shelter.cond, msg: document.querySelector('#shMsg').textContent }; });
  ok(rest.r === true && rest.cond === null && rest.msg.includes('回满'), '休息室「睡一会儿」清掉残留状态', rest);

  // 7) 靶场：升 Lv1 → 移动靶 + 免费练习弹 → 自由射击
  const r1 = await ev(() => { __ASH.stashAddItem('wood', 4); __ASH.stashAddItem('scrap', 3); __ASH.stashAddItem('parts', 2); __ASH.stashAddItem('powder', 1); const r = __ASH.shUpgrade('range'); return { r: r, lv: __ASH.shLv('range'), free: __ASH.shelterMods().rangeFree }; });
  ok(r1.r === true && r1.lv === 1 && r1.free === true, '靶场升 Lv1（木板 4 / 零件 2 / 火药 1 / 废料 3）→ 练习弹免费', r1);
  await ev(() => { __ASH.closeShelter(true); __ASH.showShelter(); }); await sleep(350);
  const rg0 = await ev(() => { const s = __ASH.shState; const i = s.weapons.findIndex(w => w && w.def.ammo); if (i >= 0 && s.active !== i) __ASH.shSwitch(i); __ASH.shSetPos(380, 100); return { i: i, targets: s.targets.length, move: s.targets.filter(t => t.move).length, active: s.active }; });
  await sleep(250);
  const rg1 = await ev(() => { const s = __ASH.shState, w = s.weapons[s.active]; return { inRange: s.inRange, active: s.active, wid: w ? w.def.id : null, mag: w ? w.mag : 0, defMag: w ? w.def.mag : 0, rate: w ? w.def.rate : 0, reload: w ? w.def.reload : 0 }; });
  const rg = Object.assign({}, rg0, rg1);
  ok(rg.targets === 4 && rg.move === 1, '靶场 Lv1：4 个靶（含 1 个移动靶）', rg);
  ok(rg.inRange === true && !!rg.wid, '走进射击道 → 进入射击状态（inRange）', rg);
  const posT = await ev(() => { const s = __ASH.shState, t = s.targets[0], off = __ASH.SH_VIEW; const sc = Math.max(1, Math.round(window.innerHeight / 300)); return { x: Math.round((t.x + off.ox - __ASH.cam.x) * sc), y: Math.round((t.y + off.oy - __ASH.cam.y) * sc) }; });
  let sh1 = null;
  for (let k = 0; k < 3; k++) { await page.mouse.move(posT.x, posT.y); await sleep(140); await page.mouse.down(); await sleep(260); await page.mouse.up(); await sleep(500); sh1 = await ev(() => { const s = __ASH.shState, w = s.weapons[s.active]; return { shots: s.shots, hits: s.hits, score: s.score, mag: w.mag, bullets: s.bullets.length }; }); if (sh1.hits > 0) break; }
  ok(sh1.shots > 0 && sh1.mag < rg.mag && sh1.hits > 0 && sh1.score >= 10, '鼠标左键在靶场自由射击：子弹打出去、命中记分、弹匣减少', sh1);
  const fr1 = await ev(() => { const s = __ASH.shState, w = s.weapons[s.active]; const am = __ASH.AMMO_ITEM[w.def.ammo]; const before = __ASH.stashCount(am); w.mag = 0; const r = __ASH.shStartReload(); return { r: r, am: am, before: before, reload: w.def.reload || 1.5, defMag: w.def.mag }; });
  await sleep(Math.round(fr1.reload * 1000) + 1500);
  const fr2 = await ev(() => { const s = __ASH.shState, w = s.weapons[s.active]; return { mag: w.mag, ammo: __ASH.stashCount(__ASH.AMMO_ITEM[w.def.ammo]), msg: document.querySelector('#shMsg').textContent }; });
  ok(fr1.r === true && fr2.mag === fr1.defMag && fr2.ammo === fr1.before, '靶场 Lv1 换弹：练习弹免费，仓库弹药不减少', { fr1: fr1, fr2: fr2 });
  const lv0 = await ev(() => { __ASH.closeShelter(true); __ASH.meta.shelter.fac.range = 0; __ASH.showShelter(); return true; });
  await sleep(350);
  const lv0a = await ev(() => { const s = __ASH.shState; const i = s.weapons.findIndex(w => w && w.def.ammo); if (i >= 0 && s.active !== i) __ASH.shSwitch(i); __ASH.shSetPos(380, 100); const w = s.weapons[s.active]; const am = __ASH.AMMO_ITEM[w.def.ammo]; __ASH.stashAddItem(am, 48); w.mag = 0; const before = __ASH.stashCount(am); const r = __ASH.shStartReload(); return { r: r, am: am, before: before, defMag: w.def.mag, reload: w.def.reload || 1.5, targets: s.targets.length }; });
  await sleep(Math.round(lv0a.reload * 1000) + 1500);
  const lv0b = await ev(() => { const s = __ASH.shState, w = s.weapons[s.active]; return { mag: w.mag, ammo: __ASH.stashCount(__ASH.AMMO_ITEM[w.def.ammo]) }; });
  ok(lv0a.targets === 3, '靶场 Lv0：只有 3 个固定靶', lv0a.targets);
  ok(lv0a.r === true && lv0b.mag === lv0a.defMag && lv0b.ammo === lv0a.before - lv0a.defMag, '靶场 Lv0 换弹从仓库扣弹（扣掉一个弹匣的量）', { lv0a: lv0a, lv0b: lv0b });

  // 8) 出击上限 HUD + 休息室 Lv1 对局结束恢复 60% 状态带入下一局
  await ev(() => { __ASH.closeShelter(true); }); await sleep(250);
  await ev(() => { __ASH.startRaid(); });
  await waitFor(() => __ASH.mode === 'play' && !!__ASH.player(), 8000); await sleep(400);
  const hud = await ev(() => { const p = __ASH.player(); return { valFood: document.querySelector('#valFood').textContent, valWater: document.querySelector('#valWater').textContent, valStam: document.querySelector('#valStam').textContent, foodCap: p.foodCap, waterCap: p.waterCap, maxHp: p.maxHp, maxStamina: p.maxStamina, hp: p.hp, food: p.food, water: p.water, stamina: p.stamina }; });
  ok(hud.food > 114.5 && hud.water > 114.5 && hud.maxHp === 120 && hud.maxStamina === 125, '开局满状态按新上限：生命 120 / 饱食 115 / 水分 115 / 耐力 125', hud);
  ok(hud.valFood.includes('/115') && hud.valWater.includes('/115') && hud.valStam.includes('/125'), 'HUD 数值按上限显示（115/115、125）', { f: hud.valFood, w: hud.valWater, s: hud.valStam });
  await ev(() => { const p = __ASH.player(); p.hp = 30; p.food = 50; p.water = 40; p.maxHp = 120; p.foodCap = 115; p.waterCap = 115; __ASH.endRaid('extracted', null); }); await sleep(300);
  const cond = await ev(() => ({ cond: __ASH.shelter.cond, sub: document.querySelector('#resultSub').textContent }));
  const expHp = (30 + (120 - 30) * 0.6) / 120, expFood = (50 + (115 - 50) * 0.6) / 115, expWater = (40 + (115 - 40) * 0.6) / 115;
  ok(!!cond.cond && Math.abs(cond.cond.hp - expHp) < 1e-3 && Math.abs(cond.cond.food - expFood) < 1e-3 && Math.abs(cond.cond.water - expWater) < 1e-3, '对局结束：休息室 Lv1 恢复 60% 状态损失（生命 30→84、饱食 50→89、水分 40→85）', { cond: cond.cond, expHp: expHp });
  ok(cond.sub.includes('休息室') && cond.sub.includes('84'), '结算副标题写明休息室恢复结果', cond.sub.slice(0, 200));
  await ev(() => { __ASH.showTitle(); }); await sleep(250);
  await ev(() => { __ASH.startRaid(); });
  await waitFor(() => __ASH.mode === 'play' && !!__ASH.player(), 8000); await sleep(400);
  const np = await ev(() => { const p = __ASH.player(); return { hp: p.hp, maxHp: p.maxHp, food: p.food, water: p.water, maxStamina: p.maxStamina, pocketCols: p.pockets.cols }; });
  ok(np.hp === 84 && Math.abs(np.food - 89) < 0.5 && Math.abs(np.water - 85) < 0.5 && np.maxHp === 120, '下一局开局带着恢复后的状态（生命 84/120、饱食 89、水分 85）', np);
  const adr = await ev(() => { const p = __ASH.player(); p.stamina = 20; const it = { id: 'adrenaline', count: 1 }; const r = __ASH.applyConsumable(p, it); return { r: r, stam: p.stamina, hp: p.hp }; });
  ok(adr.r !== false && adr.stam === 90 && adr.hp === 99, '兴奋剂：体力 +70（封顶 125）且生命 +15（84→99）', adr);
  await ev(() => { __ASH.endRaid('extracted', null); }); await sleep(250);
  await ev(() => { __ASH.showTitle(); }); await sleep(250);

  // 9) 存档持久化 + 旧存档 normalizeMeta 补齐
  const saved = await ev(() => { __ASH.saveMeta(); const m = JSON.parse(localStorage.getItem('ashzone_meta_v1')); return { fac: m.shelter.fac, crate: m.shelter.crate, cond: m.shelter.cond }; });
  ok(saved.fac.gym === 1 && saved.fac.kitchen === 1 && saved.fac.medbay === 1 && saved.fac.lounge === 1 && saved.fac.range === 0 && saved.crate === true, '避难所等级写进存档 ashzone_meta_v1', saved.fac);
  await page.reload({ waitUntil: 'load' }); await sleep(1000);
  const re = await ev(() => ({ fac: __ASH.meta.shelter.fac, crate: __ASH.meta.shelter.crate, mods: __ASH.shelterMods() }));
  ok(re.fac.gym === 1 && re.fac.kitchen === 1 && re.fac.medbay === 1 && re.fac.lounge === 1 && re.fac.range === 0 && re.crate === true && re.mods.maxHp === 120 && re.mods.maxStamina === 125 && re.mods.foodCap === 115 && re.mods.rangeFree === false, '刷新后避难所等级与加成都还在', re.fac);
  await ev(() => { const m = JSON.parse(localStorage.getItem('ashzone_meta_v1')); delete m.shelter; localStorage.setItem('ashzone_meta_v1', JSON.stringify(m)); });
  await page.reload({ waitUntil: 'load' }); await sleep(1000);
  const lg = await ev(() => ({ sh: __ASH.meta.shelter, mods: __ASH.shelterMods() }));
  ok(!!lg.sh && !!lg.sh.fac && lg.sh.fac.gym === 0 && lg.sh.fac.range === 0 && lg.sh.fac.lounge === 0 && lg.sh.fac.medbay === 0 && lg.sh.fac.kitchen === 0 && lg.sh.fac.storage === 0 && lg.sh.crate === false && lg.sh.cond === null && lg.mods.maxHp === 100, '旧存档没有 shelter 字段时 normalizeMeta 自动补齐（全 Lv0 / 未领箱）', lg.sh);

  ok(errs.length === 0, '控制台无报错', errs.slice(0, 5));
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
