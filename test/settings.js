'use strict';
// v4.3 设置页 + 存档导入导出（settings.js）
const path = require('path');
const { ROOT, SHOTS, sleep, launch, open, T } = require('./_cur');

(async () => {
  const browser = await launch();
  const t = T(browser);
  const page = await open(browser, {});
  const js = s => page.evaluate(s);

  // 1. 入口
  const entries = await js(() => ({
    aux: !!document.querySelector('#btnSetAux'),
    tb: !!document.querySelector('#screenTitle .tb-right [data-tark=settings]'),
    ch: !!document.querySelector('#chSettings'),
    pa: !!document.querySelector('#btnPauseSettings'),
    hidden: document.querySelector('#screenSettings').classList.contains('hidden'),
  }));
  t.ok(entries.aux && entries.tb && entries.ch && entries.pa, '设置入口齐全（主菜单 / 底栏 / 角色页 / 暂停页）', entries);
  t.ok(entries.hidden, '初始时设置页隐藏');

  // 2. 从主菜单打开
  await page.click('#btnSetAux'); await sleep(300);
  const st = await js(() => ({
    open: !document.querySelector('#screenSettings').classList.contains('hidden'),
    body: document.body.classList.contains('set-open'),
    vol: document.querySelector('#setVol').value,
    volv: document.querySelector('#setVolVal').textContent,
    sfx: document.querySelector('#setSfx').checked,
    shake: document.querySelector('#setShake').checked,
    fx: document.querySelector('#setFx').checked,
    ro: document.querySelector('#setExport').readOnly,
    info: document.querySelector('#setSaveInfo').textContent,
    expo: document.querySelector('#setExport').value,
  }));
  let expo = null; try { expo = JSON.parse(st.expo); } catch (e) {}
  t.ok(st.open && st.body, '主菜单「⚙ 设置 / 存档」打开设置页');
  t.ok(st.vol === '70' && st.volv === '70%' && st.sfx && st.shake && st.fx, '默认设置：音量 70% / 音效·震动·天气特效都开', { vol: st.vol, volv: st.volv, sfx: st.sfx, shake: st.shake, fx: st.fx });
  t.ok(st.ro && !!expo && expo.inv && Array.isArray(expo.inv.stash.items) && typeof expo.money === 'number', '导出框只读且是合法存档 JSON（含 inv.stash.items / money）', st.expo ? st.expo.slice(0, 90) : st.expo);
  t.ok(/^出击 \d+ 次 · 现金 ¥\d+ · 仓库 \d+ 件 · 存档 [\d.]+ KB$/.test(st.info), '存档概览行显示', st.info);

  // 3. 音量滑块
  await js(() => { const v = document.querySelector('#setVol'); v.value = '30'; v.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(150);
  const s1 = await js(() => ({ vol: __ASH.SET.vol, txt: document.querySelector('#setVolVal').textContent, ls: JSON.parse(localStorage.getItem('ashzone_settings_v1') || '{}').vol }));
  t.ok(s1.vol === 30 && s1.txt === '30%' && s1.ls === 30, '音量滑块 → SET.vol=30、标签 30%、写入 ashzone_settings_v1', s1);
  await page.screenshot({ path: path.join(SHOTS, 'settings_desktop.png') });

  // 4. 三个开关
  await js(() => { document.querySelector('#setSfx').click(); document.querySelector('#setShake').click(); document.querySelector('#setFx').click(); });
  await sleep(200);
  const s2 = await js(() => ({ sfx: __ASH.SET.sfx, shake: __ASH.SET.shake, fx: __ASH.SET.fx, ls: JSON.parse(localStorage.getItem('ashzone_settings_v1') || '{}') }));
  t.ok(s2.sfx === false && s2.shake === false && s2.fx === false && s2.ls.sfx === false && s2.ls.shake === false && s2.ls.fx === false, '三个开关点击后立即写入设置存储', s2);

  // 5. 刷新内容
  await js(() => { document.querySelector('#setExport').value = 'x'; });
  await page.click('#btnSaveRefresh'); await sleep(150);
  const ref = await js(() => { let ok = false; try { JSON.parse(document.querySelector('#setExport').value); ok = true; } catch (e) {} return { ok, msg: document.querySelector('#setMsg').textContent }; });
  t.ok(ref.ok && /刷新/.test(ref.msg), '「刷新内容」重新填入导出 JSON', ref);

  // 6. 复制 / 下载 按钮
  await page.click('#btnSaveCopy'); await sleep(500);
  const cp = await js(() => document.querySelector('#setMsg').textContent);
  t.ok(/复制|全选/.test(cp), '「复制存档」给出反馈', cp);
  await page.click('#btnSaveDownload'); await sleep(400);
  const dl = await js(() => document.querySelector('#setMsg').textContent);
  t.ok(/已生成存档文件|下载失败/.test(dl), '「下载 .json」给出反馈', dl);

  // 7. 关闭：✕ / Esc / 点遮罩
  await page.click('#btnSetClose'); await sleep(200);
  t.ok(await js(() => document.querySelector('#screenSettings').classList.contains('hidden') && !document.body.classList.contains('set-open')), '✕ 关闭设置页');
  await page.click('#btnSetAux'); await sleep(250);
  await page.keyboard.press('Escape'); await sleep(250);
  t.ok(await js(() => document.querySelector('#screenSettings').classList.contains('hidden') && !document.body.classList.contains('set-open')), 'Esc 关闭设置页');
  await page.click('#btnSetAux'); await sleep(250);
  await page.mouse.click(24, 420); await sleep(250);
  t.ok(await js(() => document.querySelector('#screenSettings').classList.contains('hidden')), '点遮罩空白处关闭设置页');

  // 8. 设置持久化：重载后仍生效
  await page.reload({ waitUntil: 'load' }); await sleep(700);
  const ps = await js(() => ({ vol: __ASH.SET.vol, sfx: __ASH.SET.sfx, shake: __ASH.SET.shake, fx: __ASH.SET.fx }));
  t.ok(ps.vol === 30 && ps.sfx === false && ps.shake === false && ps.fx === false, '重载后设置保持（音量 30 / 三项关闭）', ps);
  await page.click('#btnSetAux'); await sleep(250);
  const ui2 = await js(() => ({ vol: document.querySelector('#setVol').value, txt: document.querySelector('#setVolVal').textContent, sfx: document.querySelector('#setSfx').checked, shake: document.querySelector('#setShake').checked, fx: document.querySelector('#setFx').checked }));
  t.ok(ui2.vol === '30' && ui2.txt === '30%' && ui2.sfx === false && ui2.shake === false && ui2.fx === false, '重载后设置页控件反映已保存的状态', ui2);

  // 9. 非法导入
  const m0 = await js(() => __ASH.meta.money);
  await js(() => { document.querySelector('#setImportText').value = 'not json'; document.querySelector('#btnSaveImport').click(); });
  await sleep(300);
  const bad1 = await js(() => ({ msg: document.querySelector('#setMsg').textContent, bad: document.querySelector('#setMsg').classList.contains('bad'), money: __ASH.meta.money }));
  t.ok(/不是合法的 JSON/.test(bad1.msg) && bad1.bad && bad1.money === m0, '非法 JSON 导入被拒并提示（存档未动）', bad1);
  await js(() => { document.querySelector('#setImportText').value = '{"hello":1}'; document.querySelector('#btnSaveImport').click(); });
  await sleep(300);
  const bad3 = await js(() => ({ msg: document.querySelector('#setMsg').textContent, money: __ASH.meta.money }));
  t.ok(/不是《灰域拾荒》的存档/.test(bad3.msg) && bad3.money === m0, '非本游戏 JSON 被拒并提示', bad3);
  await js(() => { document.querySelector('#setImportText').value = '   '; document.querySelector('#btnSaveImport').click(); });
  await sleep(300);
  t.ok(/没有可导入的内容/.test(await js(() => document.querySelector('#setMsg').textContent)), '空内容导入被拒并提示');

  // 10. 导入合法存档 → 重载生效
  const payload = await js(() => { const o = JSON.parse(document.querySelector('#setExport').value); o.money = 12345; o.raids = 7; return JSON.stringify(o); });
  await page.evaluate((s) => { document.querySelector('#setImportText').value = s; }, payload);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), js(() => document.querySelector('#btnSaveImport').click())]);
  await sleep(800);
  const af = await js(() => ({ money: __ASH.meta.money, raids: __ASH.meta.raids, sfx: __ASH.SET.sfx }));
  t.ok(af.money === 12345 && af.raids === 7, '导入存档后重载：现金 12345 / 出击 7', af);
  t.ok(af.sfx === false, '导入存档不会覆盖本机设置（音效仍是关）');
  await page.click('#btnSetAux'); await sleep(250);
  const ex2 = await js(() => JSON.parse(document.querySelector('#setExport').value));
  t.ok(ex2.money === 12345 && ex2.raids === 7, '导入后导出框内容与新存档一致');

  // 11. 清空存档（两次确认）
  await page.click('#btnSaveWipe'); await sleep(250);
  const w1 = await js(() => ({ txt: document.querySelector('#btnSaveWipe').textContent, money: __ASH.meta.money, ls: !!localStorage.getItem('ashzone_meta_v1') }));
  t.ok(/再点一次/.test(w1.txt) && w1.money === 12345 && w1.ls, '「清空存档」第一次点击只进入确认态（存档未动）', w1);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#btnSaveWipe')]);
  await sleep(800);
  const w2 = await js(() => ({ money: __ASH.meta.money, raids: __ASH.meta.raids, items: (__ASH.meta.inv.stash.items || []).length }));
  t.ok(w2.money === 600 && w2.raids === 0, '第二次点击清空并存档重载为默认（现金 600 / 出击 0）', w2);

  // 12. 角色页入口 / 自动关闭
  await js(() => __ASH.showCharScreen()); await sleep(350);
  await page.click('#chSettings'); await sleep(300);
  const chOpen = await js(() => !document.querySelector('#screenSettings').classList.contains('hidden') && __ASH.mode === 'char');
  t.ok(chOpen, '角色页「⚙ 设置」打开设置页（mode 仍为 char）');
  // 输入框里 Escape → 关掉设置页
  await page.focus('#setImportText'); await sleep(80);
  await page.keyboard.press('Escape'); await sleep(250);
  t.ok(await js(() => document.querySelector('#screenSettings').classList.contains('hidden')), '焦点在导入框时按 Esc 也能关设置页');
  await js(() => { __ASH.openSettings(); __ASH.showTitle(); }); await sleep(200);
  t.ok(await js(() => document.querySelector('#screenSettings').classList.contains('hidden') && __ASH.mode === 'title'), '切回主界面时设置页自动关闭');

  // 13. 暂停页入口 + 层级
  await js(() => __ASH.showCharScreen()); await sleep(200);
  await js(() => __ASH.deployRaid()); await sleep(1000);
  const inPlay = await js(() => __ASH.mode);
  await js(() => __ASH.togglePause()); await sleep(350);
  await page.click('#btnPauseSettings'); await sleep(300);
  const pa = await js(() => ({ open: !document.querySelector('#screenSettings').classList.contains('hidden'), mode: __ASH.mode, z: getComputedStyle(document.querySelector('#screenSettings')).zIndex, z2: getComputedStyle(document.querySelector('#screenPause')).zIndex }));
  t.ok(inPlay === 'play' && pa.open && pa.mode === 'pause' && (+pa.z > +pa.z2), '暂停页「⚙ 设置 / 存档」打开设置页并压在暂停页之上', { inPlay, ...pa });
  await page.screenshot({ path: path.join(SHOTS, 'settings_pause.png') });
  await js(() => __ASH.closeSettings()); await sleep(200);
  t.ok(await js(() => __ASH.mode === 'pause' && !document.querySelector('#screenPause').classList.contains('hidden')), '关闭设置页后仍是暂停页');
  await js(() => { __ASH.renderSettings(false); }); await sleep(100);
  const noSet = await js(() => { const o = __ASH.meta; return !('settings' in o) && !('SET' in o); });
  t.ok(noSet, '设置不写进存档 meta（导入导出只含游戏进度）');
  await js(() => __ASH.showTitle()); await sleep(200);

  // 14. 手机视口
  const mp = await open(browser, { w: 844, h: 390, dpr: 2, touch: true, mobile: true });
  await mp.evaluate(() => __ASH.openSettings()); await sleep(350);
  const mb = await mp.evaluate(() => {
    const c = document.querySelector('.set-card').getBoundingClientRect();
    const b = document.querySelector('#btnSetClose').getBoundingClientRect();
    const ids = ['#btnSaveCopy', '#btnSaveDownload', '#btnSaveImport', '#btnSaveFile', '#btnSaveWipe'];
    return {
      w: c.width, h: c.height, x: c.x, vw: innerWidth, vh: innerHeight,
      btnIn: b.top >= 0 && b.right <= innerWidth && b.width > 0,
      btns: ids.every(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.width > 10 && r.height > 10; }),
      noH: document.documentElement.scrollWidth <= innerWidth + 1,
      scrollable: document.querySelector('.set-card').scrollHeight > document.querySelector('.set-card').clientHeight,
    };
  });
  await mp.screenshot({ path: path.join(SHOTS, 'settings_mobile.png') });
  t.ok(mb.w <= mb.vw && mb.x >= -1 && mb.btnIn, '手机视口：设置面板不超出屏幕、关闭按钮在屏内', mb);
  t.ok(mb.btns && mb.noH, '手机视口：导出/导入/清空按钮尺寸可点、页面无横向滚动', mb);
  t.ok(mb.scrollable, '手机视口：矮屏时面板内部可纵向滚动');
  await mp.evaluate(() => __ASH.closeSettings()); await sleep(200);
  t.ok(await mp.evaluate(() => document.querySelector('#screenSettings').classList.contains('hidden') && __ASH.mode === 'title'), '手机视口：关闭设置页回到主界面');

  await t.end([page, mp]);
})();
