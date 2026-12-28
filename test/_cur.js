'use strict';
// v4.3 现行规则测试小工具：起浏览器 / 开页 / 断言计数 / 收尾
const { puppeteer, EDGE } = require('./_env');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BASE = 'file:///' + path.join(ROOT, 'index.html').split(path.sep).join('/');
const SHOTS = path.join(ROOT, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function launch() {
  return puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
}
async function open(browser, o) {
  o = o || {};
  const page = await browser.newPage();
  await page.setViewport({ width: o.w || 1440, height: o.h || 810, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.mobile });
  const errs = [];
  if (!o.quiet) {
    page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  }
  const url = o.url || BASE;
  await page.goto(url, { waitUntil: 'load' });
  await sleep(450);
  if (o.fresh !== false) {
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await page.goto(url, { waitUntil: 'load' });
    await sleep(650);
  }
  page._errs = errs;
  return page;
}
function T(browser) {
  let pass = 0, fail = 0;
  return {
    ok(c, name, extra) {
      if (c) { pass++; console.log('PASS ' + name); }
      else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); }
    },
    async end(pages) {
      for (const p of (pages || [])) for (const e of ((p && p._errs) || [])) { fail++; console.log('FAIL 控制台无报错 — ' + e); }
      console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
      try { await browser.close(); } catch (e) {}
      process.exit(fail ? 1 : 0);
    }
  };
}
module.exports = { puppeteer, EDGE, ROOT, BASE, SHOTS, sleep, launch, open, T };
