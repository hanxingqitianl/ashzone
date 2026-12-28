/* 迁移包 · 测试依赖定位（尽量让 test/ 在新机器上也能直接跑）
 *
 * 依赖：
 *   - puppeteer-core（只做 CDP 驱动，不下载浏览器）
 *   - 本机已有的 Edge / Chrome / Chromium
 *
 * 可用环境变量覆盖：
 *   PUPPETEER_PATH  puppeteer-core 包所在目录（或 npm 包名）
 *   EDGE_PATH       浏览器可执行文件路径
 *
 * 默认顺序：
 *   1) 环境变量
 *   2) 解压目录里的 node_modules（在包根目录 `npm i` 后）
 *   3) 全局模块 `puppeteer-core`
 *   4) 本机开发环境里那份（原样保留，换机器后自动跳过）
 */
'use strict';
const fs = require('fs');
const path = require('path');

function firstExisting(list) {
  for (const p of list) {
    try { if (p && fs.existsSync(p)) return p; } catch (e) { /* ignore */ }
  }
  return null;
}

function resolvePuppeteer() {
  const cands = [];
  if (process.env.PUPPETEER_PATH) cands.push(process.env.PUPPETEER_PATH);
  cands.push('puppeteer-core');
  cands.push(path.join(__dirname, '..', 'node_modules', 'puppeteer-core'));
  cands.push('C:/Users/Administrator/.dsh/profiles/desktop/node_modules/puppeteer-core');
  for (const c of cands) {
    try { return require(c); } catch (e) { /* try next */ }
  }
  throw new Error('找不到 puppeteer-core：请在解压目录执行 `npm i`，或把环境变量 PUPPETEER_PATH 指向已有的 puppeteer-core 包目录。');
}

function resolveBrowser() {
  if (process.env.EDGE_PATH) return process.env.EDGE_PATH;
  const list = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  return firstExisting(list) || undefined;
}

const puppeteer = resolvePuppeteer();
const EDGE = resolveBrowser();
module.exports = { puppeteer, EDGE, resolvePuppeteer, resolveBrowser };
