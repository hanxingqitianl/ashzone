# 灰域拾荒 · 迁移包说明（v4.11）

这个目录是《灰域拾荒 ASHEN ZONE》的完整可搬运副本：**游戏本体只有一个 `index.html`**，其余是说明文档、自动化测试和截图。
把整个文件夹拷走 / 解压到任何机器都能直接玩；要跑测试或继续开发时再看下面的步骤。

---

## 1. 包里有什么

```
ashzone/
├─ index.html          ← 游戏本体（单文件，HTML+CSS+JS 全在里面，约 466 KB）
├─ README.md           ← 玩法、系统规则、数值表、设计思路、已知限制（最全的说明）
├─ MIGRATION.md        ← 本文件：怎么搬、怎么跑、怎么继续改
├─ package.json        ← 可选：给测试用的 npm 脚本与唯一依赖 puppeteer-core
├─ assets/            ← 参考图（assets/ref/）与取样贴图（assets/tiles/，16×16 PNG）
├─ SHA256SUMS.txt      ← 关键文件的 SHA-256
├─ test/               ← 无头浏览器（Edge/Chrome）自动化测试脚本（38 个 .js，其中 33 个进回归套件）
│   ├─ _env.js         ← 迁移用：自动定位 puppeteer-core 与浏览器（可用环境变量覆盖）
│   ├─ _cur.js         ← v4.3 现行测试的公共工具（launch / open / T.ok / sleep / BASE / SHOTS）
│   ├─ _syn.js         ← 语法检查（抽出 <script> 用 new Function 编译）
│   ├─ run_current.js  ← 一键跑「当前版本」回归套件（33 个脚本，约 8–9 分钟）
│   ├─ flow.js / combat.js / aim.js / mobile.js / tutorial.js / ui.js
│   │                   ← v4.3 端到端：主流程、战斗、瞄准、触屏、教程、界面
│   ├─ stash.js / camp.js / camp_hub.js / guns.js / infinite.js / weather.js
│   │                   ← v4.3 规则：仓库快捷栏、商人任务、主界面入口、枪械、作者模式、时间天气
│   ├─ tark_menu.js / tark_screens.js ← 主界面与角色/交易/任务页的多分辨率布局
│   ├─ shelter.js      ← v4.3 避难所 47 项：实景行走/碰撞/升级/制作/休息/靶场/补给箱/状态带入
│   ├─ shelter_shots.js ← 避难所截图脚本（桌面 1440×810 + 触屏 844×390，输出 shots/shelter_*.png）
│   ├─ settings.js     ← v4.3 设置页与存档导入导出 34 项（入口/音量·开关持久化/导出/导入校验/清空二次确认/手机布局）
│   ├─ char_pack.js    ← v4.3 角色页携带格 31 项（口袋/弹挂/背包与仓库同尺寸格、仓库→装备/口袋/弹挂/背包拖放、出击/阵亡/撤离/手机）
│   ├─ collider.js    ← v4.3 碰撞体贴住轮廓 19 项（汽车 18px 车壳 / 树干 / 木箱 / 路灯 / 石头、车边无隐形墙、贴车壳停下、车边 flow 不卡）
│   ├─ squads.js      ← v4.3 拾荒者/行尸规则 18 项（5 支小队、边缘出生不扎堆、出生奔最近建筑、行尸只在楼外生成、追远 430px 回家）
│   ├─ shelter_storage.js ← v4.3 避难所「仓库」升级 22 项（入口大厅货架、材料门槛、14×12→14×16、硬容量塞满提示、旧档归一、手机视口）
│   ├─ search_los.js  ← v4.4 搜索视线 11 项（隔 1 格厚墙不提示/不读条/不开面板、同侧 12px 与真实容器 83 个能搜）
│   ├─ spawn.js        ← v4.3 出生点修复 10 项（死角判定/chooseSpawn 不落死角/连开 60 局可移动/落死角自动挪出）
│   ├─ loot_equip.js   ← v4.3 破产时直接穿尸体装备 30 项（点「装备」/塞不下自动穿/不偷换主武器/旧装备不丢/全部拿取/手机视口）
│   └─ v4_core / v4_flow / v4_search / v4_dnd / v42 / v4_quick / smoke / ui_eft / camp_mobile / tut_mobile
│                       ← 旧版规则回归（已按 v4.3 修过锚点，仍全绿，一并纳入套件）
└─ shots/              ← 截图（开发过程证据；测试运行时会按同文件名覆盖）
```

## 2. 三分钟上手

1. **直接玩**：双击 `index.html`（桌面 Chrome / Edge / Safari，或手机浏览器横屏）。不需要安装、不需要联网、不需要构建。
2. 页面先到**主界面**：`进入灰域 / 角色 / 交易 / 避难所 / 退出`。
   - 第一次点「进入灰域」会进**新手训练**（6 步，可跳过）。
   - 训练完成或跳过后进**角色页**整备，再点「进入灰域 ▶」正式出击：出生点随机，地图上自动标出本局的 2 个撤离点，站进光柱自动读条撤离。
3. 存档自动存在浏览器 `localStorage` 里（键名 `ashzone_meta_v1`），刷新页面不丢；设置页（主界面「⚙ 设置 / 存档」、底栏「⚙ 设置」、角色页 / 暂停页的「⚙ 设置」）里可以调音量与画面开关、**导出 / 导入 / 清空存档**（设置另存 `ashzone_settings_v1`，不随存档走）。

## 3. 搬到另一台机器

### 只想玩 / 给别人玩
把 `index.html` 单独发过去就行；或者把整个 `ashzone/` 目录（或 zip）拷过去双击。无需服务器。

### 想在上面继续跑测试（可选项）
需要的只有三样：**Node.js 18+**、一台装了 **Chrome / Edge / Chromium** 的机器、`puppeteer-core`（仅驱动，不下载浏览器）。

```powershell
# 在解压出来的 ashzone/ 目录里
npm i                      # 只装 puppeteer-core（约几 MB）
node test/_syn.js          # 语法检查
node test/run_current.js   # 一键跑当前套件（约 1~2 分钟）
```

不想 `npm i`，也可以直接指向已有依赖和浏览器：

```powershell
# PowerShell
$env:PUPPETEER_PATH = "D:/somewhere/node_modules/puppeteer-core"
$env:EDGE_PATH      = "C:/Program Files/Google/Chrome/Application/chrome.exe"
node test/run_current.js
```

```bash
# macOS / Linux
export PUPPETEER_PATH=/usr/local/lib/node_modules/puppeteer-core   # 或 npm 包名
export EDGE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node test/run_current.js
```

- `_env.js` 的顺序是：环境变量 → 本地 `node_modules/puppeteer-core` → 全局模块 → 开发机旧路径（找不到自动跳过）。
- 浏览器默认探测 Windows / macOS / Linux 上常见的 Chrome、Edge、Chromium 安装位置；找不到就设 `EDGE_PATH`。
- 所有测试用 `Edge` 无头打开 `file://…/index.html`，过程会重新写 `shots/` 里对应的截图。
- 期望结果（v4.3 本次交付时）：`_syn.js` 输出 `syntax OK`；`run_current.js` 跑 33 个脚本、约 8–9 分钟，结尾 `ALL OK · 33 scripts`（v4.3 新增/改写的 17 个：flow 13、combat 10、aim 7、mobile 10、tutorial 17、ui 17、stash 20、camp 22、camp_hub 15、tark_menu 12、tark_screens 12、guns 17、infinite 14、weather 15、settings 34、spawn 10、loot_equip 30；加上 shelter 47 与旧版 v4_core 34 / v4_flow 20 / v4_search 25 / v4_dnd 24 / v42 16，全部 0 failed）。
- 说明：headless 环境下 `requestAnimationFrame` 的 `dt` 有 0.05s 上限，读条/时间类断言比真机慢，脚本里的等待时间已按此放宽。

### 想挂到网上（可选，仍然是静态托管）
`index.html` 是纯静态单文件，丢到任意静态托管即可：GitHub Pages、Netlify Drop（拖文件夹）、Cloudflare Pages、Vercel，或自己机器上 `python -m http.server 8080` 后手机同 Wi-Fi 访问。发布后存档跟着域名走（`file://` 与 `http(s)://` 的 localStorage 互不相通）。

## 4. 存档与调试参数

- **存档键**：`localStorage['ashzone_meta_v1']` —— 包含 `raids / extracts / totalValue / best / tutDone / granted / inv.stash{cols,rows,items[]} / inv.equip{...} / inv.carry / inv.bind / money / rep / stock / quests / guideSeen / owner / unlimited`。旧版 8×8 仓库存档载入时会自动扩成 14×12（已有物品格子不变、不丢东西）。
- **设置键**：`localStorage['ashzone_settings_v1']` —— `{vol:70, sfx:true, shake:true, fx:true}`，与存档分开存放；设置页里的导入 / 清空存档不会动它。
- **导出 / 导入存档（界面）**：设置页（主界面「⚙ 设置 / 存档」）→「复制存档 / 下载 .json」导出；把 JSON 粘进导入框点「导入存档」或「从文件选择」→ 校验通过即整档覆盖 `ashzone_meta_v1` 并自动重载；「清空存档」需连点两次。
- **导出 / 导入存档**（浏览器 DevTools Console）：
  ```js
  copy(localStorage.getItem('ashzone_meta_v1'))            // 导出：复制到剪贴板
  localStorage.setItem('ashzone_meta_v1', '……粘贴……');    // 导入：然后刷新
  // 或者整档备份：copy(JSON.stringify(localStorage)) / 逐键写回
  ```
- **房主无限物资**：带 `?inf=1` 打开一次即在本机解锁（`meta.owner=true`），只有房主浏览器会出现「无限物资」开关（默认关，可在仓库头部点开）。别人打开就是正常搜打撤。
- **时间 / 天气调试**：`?t=03:00&w=bloodmoon`（`t` 支持 `HH:MM` 或 0–1439 分钟；`w` 可填 `clear / overcast / rain / storm / fog / sandstorm / bloodmoon`）。
- **调试钩子**：`window.__ASH` 暴露 `mode / raid / meta / startRaid / openLoot / bagAdd / carrAll / chooseSpawn / chooseExits / rollLoot / update / render` 等，测试就是这么驱动和断言的。

## 5. 继续开发：代码地图（全在 index.html 里）

| 位置 | 内容 |
| --- | --- |
| `<style>`（文件前半） | 全部 CSS：变量 `:root`（配色）、常见组件 `.btn/.panel`、塔科夫风界面 `#screenTitle`（主界面）、`#screenChar`（角色/仓库/装备页）、`#screenTrade`、`#screenQuests`、`#screenDeploy`（遗留）、搜刮界面 `#screenLoot`、结算 `#screenResult`、触屏摇杆与按钮 |
| `<body>` 里的 HTML | 所有界面的 DOM 骨架：HUD（`#hud`、时钟 `#clockPanel`、小地图 `#minimap`、目标 `#objText`）、各浮层 `#screenXxx`、`#toasts`、`#tutBox`、`#lootItems` 等 |
| `<script>` JS 数据表 | `ITEMS`（物品/装备/弹药/消耗品/武器占位）、`WEAPONS` + `AMMO/AMMO_ITEM/AMMO_NAME`（14 把枪 7 口径）、`LOOT` + `CONTAINER_DEFS`、`BUILDINGS`（17 栋）+ `generateWorld()`、`EXIT_DEFS/chooseExits/chooseSpawn`、`TRADERS/QUESTS`（5 商人 10 任务）、`ENEMY_DEF`（行尸/跑尸/壮尸/拾荒者/掠夺者/重装守卫）、`WX` 天气表 |
| JS 入口 | `boot()` → `generateWorld()` → `bindGameInput()` → `normalizeMeta()` → `showTitle()`；主循环 `frame()` |
| 画风 | 立绘 `SPR`（16×24 双帧）/ 调色板 `PAL_*`；枪 `gunSprite()`+`drawGun()`；近战 `meleeSprite()`（刀 22×12 / 铲 26×14）+`drawMelee()` 弧光；后期 `hd2dPass()`（调色 / 泛光 46% / 移轴）；环境动态：`cloudBlob` 云影、`world.tufts` 草叶、`world.sparkles` 波光、夜里萤火 |
| 关键函数 | `startRaid()` / `endRaid()` 对局生命周期；`update(dt)` 移动/计时/天气/交互；`updateEnemies/updateBullets/fireWeapon` 战斗；`openLoot/renderLootUI/takeContainerItem/finishTake` 搜刮（含 0.8/1.2s 读条与虚影揭示）；`renderCharScreen` 角色页；`drawScene/drawWeatherFX/drawMinimap` 画面；`bindGameInput` 所有键鼠/触屏/拖放事件（Pointer Events，`#dndGhost` 虚影） |

改东西的优先顺序：改数值/加枪 → 动 `ITEMS / WEAPONS / AMMO / 商人 stock`；加建筑 → `BUILDINGS` + `generateWorld` 家具分支；调规则 → 对应 `update*` 函数；调样式 → 结尾那段主题 CSS 覆盖最早的主题即可。改完先 `node test/_syn.js`，再 `node test/run_current.js`。

## 6. 测试脚本的现状

**当前（v4.4）套件 = `run_current.js` 里的 33 个脚本，全绿**：

- 表现层 v4.4 打磨（无新增脚本）：去糊去黄（`hd2dPass` 只留冷灰暗角 + 无模糊泛光，`drawWeatherFX` 删暖黄罩，路灯改冷白）；人物立绘 16×24→20×30 三套重画；枪械 34×16→44×22 六类重画；`makeCrate/makeAmmoBox/makeMedCabinet/makeLocker/makeBin` 放大并细化（箱体**碰撞盒仍按 `CONTAINER_DEFS.cw/ch` 的 16×12 / 16×11 / 14×20 / 14×22 / 12×16**，不跟着贴图膨胀）；`paintWalls` 错缝砖 + 朝室内一侧开窗；`buildEnemies()` 拾荒者出生候选加「必须走得到最近建筑（`flowTo(buildingHidePoint(...))` 在出生格的值 ≥0）」校验，队员 `findFreeNear` 同样要求落在同一连通区——修掉 `squads.js` 因随机流变化而暴露的「出生在封闭角落、永远进不了屋」死角。

- v4.3 新增/改写（14 个，统一用 `test/_cur.js` 的 `launch/open/T.ok/sleep`）：`flow` 20、`combat` 10、`aim` 7、`mobile` 10、`tutorial` 18、`ui` 17、`stash` 20、`camp` 22、`camp_hub` 15、`tark_menu` 12、`tark_screens` 12、`guns` 17、`infinite` 14、`weather` 15。
- 避难所专项：`shelter.js` 47 项（截图脚本 `shelter_shots.js` 输出 `shots/shelter_*.png`）。
- 设置页 / 存档导入导出专项：`settings.js` 34 项（截图输出 `shots/settings_*.png`）。
- 角色页携带格专项：`char_pack.js` 31 项（截图输出 `shots/char_pack_*.png`）：口袋 / 弹挂 / 背包格子与仓库 `--cell` 同尺寸、仓库物品可直接拖进装备槽 / 口袋 / 弹挂 / 背包、包内挪位 / 跨容器互拖 / 拖回仓库 / 拖到武器槽、弹挂背包里有东西时拒绝卸下或替换、`meta.inv.bags` 真实存储并在出击时带进对局（阵亡即丢、撤离回仓）、5-0 绑定补给不再重复带。
- 碰撞体专项：`collider.js` 19 项：`world.rects` 记录每个道具的像素矩形（车 18×(长-4)、树干 4~5×9~10、木箱 16×12、灯杆 5×6、石头 14×10），`solidAt`/`blockedCircle` 算「点/圆 vs 矩形」；断言车壳外 2px 不再是实心、半径 5px 的人正好贴着车壳站（4px 被挡 / 5px 可站）、按住朝车走停在「车壳 - 半径」、树/箱/灯旁能走过去、人贴着车站时 `buildFlow` 仍有流场、抽 200 次 `chooseSpawn` 全部站得住；调试叠层见 `shots/collider_debug.png`。
- 新手配装 / 近战刀不掉落：`tutorial.js` 18 项、`v4_core.js` 34 项、`stash.js` 20 项、`combat.js` 10 项、`flow.js` 20 项、`v4_dnd.js` 24 项（第一次打完教程后「当前配装」自动装上 AKM + 军工铲 + 旧钢盔 + 旧夹克 + 帆布弹挂 + 帆布背包，口袋 3 件消耗品，弹挂里 7.62×39 ×60；跳过教程只给保底手枪；阵亡保留近战刀）。
- 出生点专项：`spawn.js` 10 项。
- 破产直接穿尸体装备专项：`loot_equip.js` 30 项（截图输出 `shots/loot_equip_*.png`）。
- 拾荒者 / 行尸规则专项：`squads.js` 18 项（全场 5 支小队、玩家与拾荒者都在地图边缘出生且不扎堆、拾荒者出生即去最近建筑、行尸只在建筑外生成但可游荡进屋、追击拉远 430px 放弃并回家）。
- 避难所「仓库」升级专项：`shelter_storage.js` 22 项（入口大厅货架 E 交互 → 第 6 间设施、材料门槛、14×12→14×16、仓库硬容量塞满提示、旧档行数归一、角色页 14 列与 844×390 布局）。
- 搜索视线专项：`search_los.js` 11 项（`losClearTo` 从目标中心朝玩家走、跳过目标自身实心段后再撞实心才算墙；隔 1 格厚的墙相距 28px 不显示提示 / 按 E 不读条 / 不开面板；同侧 12px 可搜可开面板；跨墙的车搜不到；同侧 >30px 也搜不到；真实容器 83 个抽样全通）。
- **破产穿不上尸体装备（v4.3）**：尸体掉装备一直没问题（`killEnemy()` 会 push 枪 / 对应口径子弹 / 护甲 / 头盔 / 弹挂 / 背包），问题在「拿走」只有 `finishTake() → bagAdd()` 一条路，而口袋 4 个单格只收 1×1（枪 2×1、护甲背包 2×2 全塞不进）。现在 `renderLootUI()` 给已揭示的装备加「装备」按钮（`.li-eq`），点击走 `equipFromContainer()` → `equipDirect()` 直接穿上；`finishTake()` 在 `bagAdd` 返回 0 且是装备、且 `autoEquipFits()` 成立（空槽位 / 更好的护甲）时也自动改成直接装备（两把主武器都满时不偷换，只提示点「装备」）；换下的旧装备由 `stowOld()` 先塞背包 / 弹挂 / 口袋、都放不下就回容器（不往同类型新容器里塞）；旧弹挂 / 背包里还有东西时拒绝更换。
- **出生点卡死修复（v4.3）**：`chooseSpawn()` 以前只查 6px 净空，地图上有 10 个「站得下但四面走不动」的格子（两排实心格之间 1 格宽的死胡同 (25..32,19)、角落 (12,7)、(32,20)），落上去就出不来（约 0.2%/局）。现在加了 `spawnReachable()`（4px 细网格洪泛，可达面积 < 150 格即弃）、`spawnFree()`、`safeSpawn()`、`escapeStuck()`；`update()` 每 0.35s 复查一次，落在死角会被自动挪到最近能走动的地方；重叠实心格则立刻用 `findFreeNear` 挪出。
- 同时修了随机出生引起的两处测试假失败：`flow.js`（按 D 顶墙）与 `mobile.js`（往右拖左摇杆顶墙）都改成先 `__ASH.teleport()` 到「右侧空旷」的落脚点再测（mobile.js 9→10 项）。
- 旧版规则回归（仍有效、已按 v4.3 改过锚点）：`v4_core` 34、`v4_flow` 20、`v4_search` 25、`v4_dnd` 24、`v42` 16、`v4_quick`、`smoke`、`ui_eft`、`camp_mobile`、`tut_mobile`。
- 写测试的几个坑（都已踩过）：① 页面里的 `$` 是 IIFE 局部变量，`page.evaluate` 里必须 `document.querySelector('#x')`；② headless 下 `requestAnimationFrame` 的 `dt` 被 `Math.min(.05, …)` 钳住，墙钟时间 ≠ 模拟时间——要"按住左键 1 秒"这类断言就直接循环调 `__ASH.update(0.05)`，换弹/读条类改成轮询等待；③ `teleport` 之后镜头是 lerp 收敛的，断言"镜头不动"前要等它停稳（并落到地图中间空旷处，否则按 D 会被 clamp 或墙挡住）；④ `page.evaluate` 的返回值会 JSON 序列化，`Infinity` 会变成 `null`，要在页面内 `String(...)` 后再带出来；⑤ 新档必须先 `meta.tutDone = true; grantStarter(); saveMeta(); showCharScreen()` 才能 `deployRaid()`（否则进教程）；⑥ `normalizeMeta()` 会把普通玩家的 `meta.unlimited` 强制为 `false`，测作者模式要 `meta.owner = true; meta.unlimited = true; saveMeta()`；⑦ `packForRaid()` 每个快捷栏绑定位对弹药只带 `min(60, 仓库数量)` 发、耗材 1 个；⑧ 测试用钩子在 `window.__ASH`，v4.3 额外导出了 `infOn / ammoReserve / equipUid / slotAccepts / weaponSlotOf`。

v4.3 改动摘要（新增）：破产时从尸体 / 容器直接装备枪、护甲、弹挂、背包（「装备」按钮 + 塞不下自动穿，旧装备不丢）；主界面「避难所」是可自由走动的地下室实景（休息室/健身室/靶场/厨房/医疗处/入口大厅），五间设施各有 Lv0→Lv1 升级与效果，医疗处/厨房能做 11 种药品食物，靶场可自由射击，对局结束按休息室等级恢复状态；设置页可调音量/音效/屏幕震动/天气特效，并支持存档 JSON 导出、导入、清空；详见 README「v4.3 补充」。存档新增 `meta.shelter`（`normalizeMeta()` 自动补缺省，老档可直接用），设置另存 `ashzone_settings_v1`。

v4.4 改动摘要（最近一次，表现层）：HD-2D 后期去掉整屏柔光模糊 / 移轴景深 / 暖黄调色，只留冷灰暗角 + 高光泛光；路灯改冷白、晨昏暖黄罩删除；人物立绘 16×24→20×30（玩家/行尸/拾荒者重画，偏移同步）；枪械 34×16→44×22（六类重画）；墙砖改错缝砖并可开窗；木箱/军械箱/医疗柜/储物柜/垃圾桶放大重画。详见 README「v4.4 补充：去糊去黄…」。

v4.5 改动摘要（纯表现层）：小人贴图 48×72（`makeHeroSprite` + `chSpan` / `chOutline`，世界内仍按 24×36 画）；`art2()`（Scale2x/EPX）用于枪 / 近战 / 道具 / 尸体，枪 60×30 走 `GUN_SCALE=1/3`；`generateWorld()` 末尾新增 1px 粒度「细密度纹理层」（逐像素颗粒 + 草叶 / 裂缝 / 木纹 / 水波 + 人行道 8px 砖缝 + 砖墙风化）；`window.__ASH` 仍导出 `SPR / gunSprite / muzzlePoint`。参考图：`shots/art_reference_v5.png`。

v4.6 改动摘要：墙体 2.5D 立体化——`WALL_H=18` + `WALL_IMG`（4 变体，art2）+ `buildWallBlocks()` → `raid.walls`（548 块）→ `sceneList` 按 `sortY` 排序，形成墙顶受光 / 立面背光 / 墙脚阴影与前后遮挡；规则与碰撞未变。

v4.7 改动摘要：等轴测投影（`ISO_K=0.75`、`isoUpdate/w2s/s2w/aimS`、`drawWallIso`、`flat` 汽车、深度键 `x+y`）；世界逻辑未变；避难所仍是俯视。

v4.8 改动摘要：操作手感与朝向——`isoInputDir()` 把 WASD/摇杆的屏幕方向换算成等轴测世界方向（按 D 即屏幕右，世界速度大小不变），`p.vx/vy` 起步刹车缓动，镜头前瞻 14 单位；`makeHeroSprite(kind,frame,back)` 新增背面帧（`SPR.playerB/zombieB/scavB`），玩家/敌人屏幕朝上时换用；`drawWallIso()` 加砖缝/墙裙/压顶亮边与顶面暗线。测试：`test/iso_input.js`（18 项）。截图：`shots/iso_walls_v48.png`、`shots/iso_facing_up.png`、`shots/iso_facing_down.png`。

## 7. 已知限制（原样保留）

- 单文件原型：无联机、无云存档、无手柄；仅中文；竖屏手机会提示横屏。
- 数值是参考塔科夫 **调过的近似值**（口径/弹匣/射速/换弹贴近，伤害/穿深/散布为适配这个 100 血小游戏而调），不是官方原表。
- 商人/任务是写死的数据；音效是 Web Audio 现场合成（需先有一次点击）；时间取本机时钟，不同机器可能看到不同天气（可用 `?t=&w=` 固定）。
- 存档在浏览器端；换浏览器或清站点数据会丢（先按 §4 导出备份）。

---
*版本：v4.8 · 生成于 2026-12-28 · 入口 `index.html`*
