# 即梦生图清单（灰域拾荒 · 等轴测 2.5D 像素风）

> 用法：每张图把「通用前缀」+「该行提示词」拼起来丢给即梦；出图后按下面命名丢进 `assets/`（我会写导入脚本）。
> 垫图（参考风格）：`shots/art_reference_v5.png`、`shots/iso_fit_scene.png`、`shots/iso_walls_v48.png`。

## 0. 通用前缀（每条都要带）

```
等轴测 2.5D 像素游戏素材，45 度俯视角，欧式破败小镇，冷灰绿主色，1px 颗粒质感，无抗锯齿，硬边像素，光源来自左上，边缘有 1px 深色描边，画面干净无文字无水印
```

负面词：`写实照片, 3D 渲染, 模糊, 抗锯齿, 渐变光晕, 文字, 水印, UI, 边框, 多个物件堆叠, 透视错误`

## 1. 风格锚点图（3 张，1024×1024）— 先出，用来定调

| 命名 | 内容 |
| --- | --- |
| `ref_scene_road.png` | 一条斜向柏油马路 + 人行道 + 破房子一角 + 秋色枫树 + 路灯，等轴测 45°，无人 |
| `ref_scene_house.png` | 一栋带门带窗的砖房剖视（能看到室内木地板），等轴测 45°，含墙顶面与两面墙 |
| `ref_chars.png` | 同一画面里 3 个角色并排：白发粉围巾玩家 / 绿皮行尸 / 兜帽口罩拾荒者，2.5D 等轴测，脚下软阴影 |

## 2. 地面平铺贴图（256×256，可无缝平铺，正俯视别看斜）

| 命名 | 内容 |
| --- | --- |
| `tile_grass.png` | 深秋草地，暗绿为主 + 少量枯黄草叶，1px 颗粒 |
| `tile_asphalt.png` | 柏油路面，细颗粒 + 细裂缝，深灰 |
| `tile_sidewalk.png` | 人行道水泥砖，8px 一块 + 细缝 |
| `tile_dirt.png` | 泥地土路，带小石子 |
| `tile_wood.png` | 室内旧木地板，长条木板 + 木纹 |
| `tile_concrete.png` | 室内水泥地，含污渍 |
| `tile_gravel.png` | 碎石/工地 |
| `tile_water.png` | 深色水面，细波光 |

## 3. 墙体 / 建筑部件（透明底 PNG，等轴测 45°，每个部件单独一张）

| 命名 | 内容 |
| --- | --- |
| `wall_brick_a.png` | 横向砖墙段（10 砖宽），能看到顶面 + 左前暗面 + 右前亮面 |
| `wall_brick_b.png` | 纵向砖墙段（同上，竖着） |
| `wall_corner.png` | 墙的 90° 转角件 |
| `wall_door.png` | 木门（带门框），同墙体比例 |
| `wall_window.png` | 带窗的墙段（木窗框，玻璃反光） |
| `wall_ruin.png` | 破损缺口的墙段 |
| `roof_flat.png` | 平屋顶一整块（带女儿墙） |
| `roof_slant.png` | 斜屋顶（铁皮/瓦） |
| `fence_wood.png` | 木栅栏段 |

## 4. 场景道具（透明底，单个物件，等轴测 45°）

| 命名 | 内容 | 数量 |
| --- | --- | --- |
| `car_*.png` | 破旧轿车，4 色（蓝 / 红 / 灰 / 白），车头朝右 | 4 |
| `car_van.png` / `car_pickup.png` | 面包车 / 皮卡 | 2 |
| `tree_maple.png` / `tree_pine.png` / `tree_dead.png` | 秋色枫树 / 松树 / 枯树 | 3 |
| `bush_a.png` / `bush_b.png` | 枯黄灌木 | 2 |
| `crate_a.png` / `crate_b.png` | 木箱（小 / 大，带盖缝和钉子） | 2 |
| `locker.png` / `cabinet.png` / `medbox.png` | 铁皮柜 / 木柜 / 白色医疗柜（红十字） | 3 |
| `dumpster.png` | 绿色垃圾箱 | 1 |
| `barrel.png` / `tire.png` / `sandbag.png` | 油桶 / 轮胎 / 沙袋 | 3 |
| `bench.png` / `lamp.png` / `sign.png` | 长椅 / 路灯 / 路牌 | 3 |
| `rock_a.png` / `rock_b.png` | 石头 | 2 |
| `bed.png` / `shelf.png` / `counter.png` | 床 / 货架 / 柜台（室内） | 3 |

## 5. 人物精灵表（透明底，一张 4×2 或 8×2 网格，每格 64×96）

| 命名 | 内容 |
| --- | --- |
| `char_player.png` | 白发 + 粉红围巾 + 浅色外套 + 绿眼，8 方向 × 2 帧（站立 / 走） |
| `char_zombie.png` | 绿皮黄眼行尸，8 方向 × 2 帧 |
| `char_scav.png` | 兜帽 + 灰色口罩 + 棕色夹克，8 方向 × 2 帧 |

提示词补充：`角色设定图，8 方向等轴测视角（下/右下/右/右上/上/左上/左/左下），每格同样大小的透明背景，脚下带柔和阴影，头身比 1:3 的 Q 版像素小人`

## 6. 物品图标（32×32 或 64×64，透明底，正侧视图，像素风）

| 分组 | 清单 | 数量 |
| --- | --- | --- |
| 枪 | 手枪、格洛克、MP5、AKS-74U、AKM、M4、SKS、莫辛纳甘、霰弹枪、短管霰弹 | 10 |
| 近战 | 军刀、军工铲 | 2 |
| 弹药 | 9×18、5.45×39、7.62×39、12 号、7.62×54 | 5 |
| 医疗 | 绷带、止痛药、急救包、蒸馏水 | 4 |
| 食物 | 压缩饼干、罐头、矿泉水、蔬菜汤、熏肉干 | 5 |
| 装备 | 旧夹克、旧钢盔、帆布弹挂、帆布背包、登山包、防毒面具 | 6 |
| 材料 | 废金属、木板、胶带、零件 | 4 |

命名：`ico_<物品id>.png`（如 `ico_akm.png`、`ico_medkit.png`）。

## 7. 可选 UI 背景（1 张，1920×1080）

| 命名 | 内容 |
| --- | --- |
| `ui_menu_bg.png` | 黄昏小镇等轴测远景，压暗，四周留暗角，中间空地留白（给主菜单文字用） |

## 优先级（时间有限就按这个顺序出）

1. `ref_chars.png` + `char_player.png` + `char_zombie.png` + `char_scav.png`（人物最显眼）
2. `car_*.png`（4 色）+ `crate_a/b.png` + `locker/cabinet/medbox.png`（场景里最多的道具）
3. `wall_brick_a/b.png` + `wall_door.png` + `wall_window.png` + `wall_corner.png` + `tile_*`（地面 / 墙体）
4. `ico_*.png`（41 个，可一次出一张九宫格再切）
5. 其余道具 + `ui_menu_bg.png`
