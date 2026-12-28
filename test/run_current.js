/* 跑「当前版本」的回归套件（迁移后先用这个确认环境）
 * 用法：  node test/run_current.js
 * 需要：  Node 18+、本机 Edge/Chrome、puppeteer-core（见 test/_env.js 顶部说明）
 */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SUITE = [
  ['smoke.js', '首次打开/开始/无报错'],
  ['v4_quick.js', '快速冒烟（无断言输出，exit 0 即通过）'],
  ['flow.js', '13 项（v4.3）：主界面→进入灰域直接开局→移动/开火→搜刮→撤离→角色页'],
  ['combat.js', '10 项（v4.3）：血量护甲吸收/击杀计数/近战/狙击/阵亡清空装备/保底手枪'],
  ['loot_equip.js', '30 项（v4.3）：破产时从尸体/容器直接装备枪·护甲·弹挂·背包（装备按钮/装不下自动穿/旧装备不丢/不偷换主武器）'],
  ['aim.js', '7 项（v4.3）：鼠标瞄准朝向/左右/镜头跟随'],
  ['mobile.js', '9 项（v4.3）：844×390 触屏 标题/开局/摇杆/换弹按钮'],
  ['tutorial.js', '17 项（v4.3）：新档强制教程 6 步/教程撤离/初始装备/跳过'],
  ['ui.js', '17 项（v4.3）：主界面/角色 10 槽/交易/任务 布局不溢出'],
  ['stash.js', '20 项（v4.3）：初始装备/仓库 14×12/快捷栏绑定/出击扣仓/阵亡/保底'],
  ['camp.js', '22 项（v4.3）：5 商人/买货门槛/卖价/任务接取交付/整点补货'],
  ['camp_hub.js', '15 项（v4.3）：主界面 5 入口/角色-交易-避难所往返/暂停/退出/无限物资入口'],
  ['tark_menu.js', '12 项（v4.3）：主界面 3 种分辨率布局'],
  ['tark_screens.js', '12 项（v4.3）：角色/交易/任务页 桌面 + 844×390'],
  ['guns.js', '17 项（v4.3）：15 把枪/口径/图标/买枪入库/出击开火节奏/换弹消耗备弹'],
  ['infinite.js', '14 项（v4.3）：作者模式开关/换弹不耗备弹/护甲不掉/阵亡不掉装备'],
  ['weather.js', '15 项（v4.3）：?t=&w= 固定/7 种天气/确定性/血月沙暴时段/本机时间'],
  ['spawn.js', '10 项（v4.3）：出生点站得住也走得动 / 死角不入选 / 连开 60 局可移动 / 落进死角能被挪出来'],
  ['v4_core.js', '34 项：物品表/装备槽/快捷栏/随机出生与撤离/互打/掉装备/读条'],
  ['v4_flow.js', '20 项：教程→跳过→角色页→绑补给→出击→移动/开火→搜索→撤离→结算'],
  ['v4_search.js', '25 项：搜索读条/打断/虚影揭示/再点拿走/全部搜刮/主界面「避难所」进地下实景'],
  ['v4_dnd.js', '24 项：鼠标+触屏拖放（装备/仓库/快捷栏/搜刮）'],
  ['v42.js', '16 项：14×12 仓库/子弹高亮/自动撤离/全部搜刮只揭示/新地图/出生点撤离点距离'],
  ['shelter.js', '47 项（v4.3）：避难所实景行走/五间设施升级/制作/休息/靶场自由射击/补给箱/状态带入下一局'],
  ['settings.js', '34 项（v4.3）：设置页入口/音量·开关实时生效并持久化/导出 JSON/导入校验与覆盖/清空二次确认/角色页·暂停页入口/手机视口'],
  ['char_pack.js', '31 项（v4.3）：角色页口袋/弹挂/背包与仓库同尺寸格 + 仓库↔装备/口袋/弹挂/背包拖放 + 出击/阵亡/撤离/手机视口'],
  ['collider.js', '19 项（v4.3）：碰撞体贴住画出来的轮廓（汽车 18px 车壳/树干/箱子/路灯/石头）+ 车边无隐形墙 + 贴车壳停 + 流场/出生点回归'],
  ['squads.js', '18 项（v4.3）：第一张图 5 支拾荒者小队/边缘出生不扎堆/出生即奔最近建筑/行尸只在建筑外生成/追远 430px 放弃回家'],
  ['shelter_storage.js', '22 项（v4.3）：避难所新设施「仓库」升级（入口大厅货架）/14×12→14×16/仓库硬容量塞满提示/旧档行数归一/角色页与手机视口'],
  ['iso_input.js', '18 项（v4.8）：WASD 走屏幕方向（等轴测换算）/ 起步刹车缓动 / 玩家与敌人背面贴图'],
  ['search_los.js', '11 项（v4.3）：搜索要看得见目标 —— 隔一格厚的墙不显示提示/按 E 不读条/打不开面板；同侧 12px 与真实容器 83 个都能搜'],
  ['ui_eft.js', '塔科夫风界面布局截图检查（桌面 + 844×390）'],
  ['camp_mobile.js', '844×390 触屏：商人/任务界面'],
  ['tut_mobile.js', '844×390 触屏：教程提示框/跳过'],
];

let failed = 0;
const t0 = Date.now();
// 内联脚本语法：用 _syn.js（它内部 new Function 检查）
const synR = spawnSync(process.execPath, [path.join(__dirname, '_syn.js')], { cwd: ROOT, encoding: 'utf8' });
process.stdout.write((synR.stdout || '').trim() + '\n');
if (synR.status !== 0) { failed++; console.log('FAIL _syn.js'); }

for (const [file, desc] of SUITE) {
  const started = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, file)], { cwd: ROOT, encoding: 'utf8', timeout: 600000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const result = out.split(/\r?\n/).filter(l => /^RESULT\b/.test(l)).pop() || '';
  const fails = out.split(/\r?\n/).filter(l => /^\s*FAIL/.test(l)).slice(0, 3);
  const ok = r.status === 0 && fails.length === 0;
  if (!ok) failed++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${file.padEnd(15)} ${result}  (${((Date.now() - started) / 1000).toFixed(1)}s)  ${desc}`);
  for (const f of fails) console.log('     ' + f.slice(0, 200));
  if (!ok && r.error) console.log('     ' + String(r.error).slice(0, 200));
  if (!ok && r.stderr) console.log('     stderr: ' + String(r.stderr).split(/\r?\n/).slice(-6).join(' | ').slice(0, 300));
}
console.log(`\n${failed ? 'FAILED' : 'ALL OK'} · ${SUITE.length} scripts · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
process.exit(failed ? 1 : 0);
