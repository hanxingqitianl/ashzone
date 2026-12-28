// v4.3 现行规则 · 主界面布局：三档分辨率下 5 个入口都在、标题/时间天气可见、不横向溢出
const { launch, open, T, sleep } = require('./_cur');
(async () => {
  const browser = await launch();
  const t = T(browser);
  const sizes = [{ w: 1440, h: 810 }, { w: 1920, h: 1080 }, { w: 844, h: 390, touch: true, mobile: true, dpr: 2 }];
  for (const s of sizes) {
    const page = await open(browser, s);
    const r = await page.evaluate(() => { const q = document.querySelector.bind(document); const vis = e => { const b = e.getBoundingClientRect(); const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 0 && b.height > 0; }; const menus = [...q('#screenTitle').querySelectorAll('.tmenu')].filter(vis); const when = q('#titleWhen'); const txt = q('#screenTitle').innerText; return { n: menus.length, w: menus.map(e => e.textContent.trim()), when: when.textContent.trim(), whenVis: vis(when), sw: document.documentElement.scrollWidth, iw: innerWidth, h1: /灰域拾荒/.test(txt), start: menus.some(e => /灰域/.test(e.textContent)) }; });
    t.ok(r.n === 5, s.w + '×' + s.h + ' 主界面 5 个入口都在', r.w);
    t.ok(r.h1 && r.start, s.w + '×' + s.h + ' 标题与主按钮文案正确', { h1: r.h1, start: r.start });
    t.ok(r.whenVis && /灰域\s*\d{2}:\d{2}\s*·\s*\S+/.test(r.when), s.w + '×' + s.h + ' 顶部「灰域 hh:mm · 天气」可见', r.when);
    t.ok(r.sw <= r.iw + 1, s.w + '×' + s.h + ' 无横向溢出', { sw: r.sw, iw: r.iw });
    await page.close();
  }
  await t.end([]);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
