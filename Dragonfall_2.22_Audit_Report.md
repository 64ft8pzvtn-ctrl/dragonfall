# Dragonfall 2.22 — 修复与机制审计报告

## 版本基础

- 基于 Dragonfall 2.21 原项目继续修改，没有重建项目。
- 构建标识：2.22。
- 存档结构版本：51。
- 本地存档键仍为 `dragonfall-save-v24`；测试确认 2.18（47）、2.19（48）、2.20（49）、2.21（50）存档仍可读取。

## 1. 顶部功能栏

- 9 个功能按钮改为两排：第一排 4 个、第二排 5 个。
- 使用 20 列网格实现 4×5 跨列分配，确保固定为 4+5，而不是随宽度变成 3×3。
- 按钮高度、字体和间距缩小；移动端菜单宽度限制为 540px，并避开小地图。

## 2. 召唤物生命周期

所有受支持的召唤物均记录当前生命、最大生命、生成顺序、生成时间、剩余寿命和仇恨标记。每次施放生成一个新召唤物；同类数量达到上限时，移除最早生成的同类，再加入满血、完整计时的新单位。

### 各类召唤数量上限

| 职业 / 技能 | 数量上限（按有效技能等级） | 施放规则 |
|---|---:|---|
| Necromancer — Raise Skeleton | `min(8, 技能等级)` | 每次召唤 1 只；达到上限替换最早的骷髅 |
| Necromancer — Raise Skeletal Mage | `min(8, 1 + floor((技能等级-1)/3))` | 每次召唤 1 只 |
| Necromancer — Revive | `min(8, 1 + floor((技能等级-1)/3))` | 每次复生 1 只；有持续时间 |
| Necromancer — 各类 Golem | 1 | 任一时刻保留 1 个魔像；重新施放替换旧魔像 |
| Druid — Raven | `min(5, 技能等级)` | 每次召唤 1 只 |
| Druid — Summon Spirit Wolf | `min(5, 技能等级)` | 每次召唤 1 只 |
| Druid — Summon Dire Wolf | `min(3, 技能等级)` | 每次召唤 1 只；与其他狼/熊召唤类型互斥 |
| Druid — Summon Grizzly | 1 | 重新施放替换旧灰熊 |
| Druid — Vine / Spirit 召唤 | 每种 1 | 同类重新施放替换旧单位 |
| Amazon — Decoy / Valkyrie | 各 1 | 重新施放替换旧单位 |
| Assassin — Shadow Warrior / Shadow Master | 共 1 个 Shadow 位 | 两种影子共享一个位置 |
| Sorceress — Hydra | 最多 6 个 | 每次施放生成 1 个；第 7 个替换最早的 Hydra |
| Assassin — 陷阱类 | 同类最多 5 个 | 第 6 个替换同类最早的陷阱 |

### 召唤物生命与持续时间

- 技能树当前等级面板显示召唤数量、生命值和持续时间；游戏内状态面板显示每个单位的当前 HP / 最大 HP / 剩余秒数。
- 常驻召唤物显示“常驻”，表示被击杀或被同类替换前不会因倒计时消失。
- Revive、Raven、Druid 藤蔓/灵宠、Valkyrie、Decoy、Shadow 和 Hydra 使用各自的技能等级持续时间。
- 旧存档中没有新生命周期字段的召唤物会在重施该技能时补齐分组与生成顺序，避免旧召唤物绕过新数量上限。

## 3. 仇恨与持续技能

- 普通怪物和精英怪会优先选择 520 游戏单位范围内最近的有效召唤物作为目标，并对召唤物造成伤害；召唤物 HP 降至 0 后移除。
- Boss 保留原有首领 AI 和玩家仇恨逻辑，不会被此通用仇恨分支覆盖。
- 召唤物继续自动寻找附近敌人并攻击。
- 召唤物 / 持续效果面板列出所有活动召唤、陷阱和玩家持续计时字段，包括 Armageddon、Hurricane、Thunderstorm、Blade Shield、Enchant、Energy Shield、职业增益和光环等。
- Fissure、Volcano、Bone Wall、Bone Prison、Assassin 陷阱、Blade Sentinel 等效果按剩余寿命倒计时；同类重施按各自上限替换最早实例。
- Armageddon、Hurricane、Thunderstorm、Blade Shield 等再次施放时重置持续时间。
- 修复 Thunderstorm 被投射物分支提前拦截、导致持续计时器不启动的问题。

## 4. 自动化验证

- `node --check game.js`：通过。
- `node audit/run-audit.js`：94/94 测试通过。
- 210 项技能施放探针（基础伤害 100）：0 施放异常、0 无可观察效果。
- 210 项技能施放探针（基础伤害 0）：0 施放异常、0 无可观察效果。
- CSS：282 条顶层规则，0 解析错误。
- 存档兼容：2.18–2.21 版本回归测试通过。
- ZIP 完整性：打包后执行 `unzip -t` 检查。

## 5. 验证边界

- 本轮自动化已实际调用 Necromancer、Druid、Sorceress 和 Assassin 的召唤/持续技能函数，检查数量上限、满血替换、计时刷新和仇恨目标选择。
- Chromium 无头截图在当前环境超时，未完成真实浏览器画面验收；iPhone Safari 真机触控与横竖屏验收也未完成。
- 部分召唤 HP 与持续时间属于 Dragonfall 当前实现的游戏数值，不应视为所有技能逐项复刻 Diablo II 原版底层数据。
