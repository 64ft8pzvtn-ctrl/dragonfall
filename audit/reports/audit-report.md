# Dragonfall 2.19 数值系统审计与修复报告

## 当前阶段

- 第一阶段：项目扫描与审计方案，已完成。
- 第二阶段：属性字段注册、技能/装备数据完整性检查和计算依赖初步追踪，进行中。
- 第三阶段：独立参考计算引擎，已建立第一批纯函数模块。
- 第四阶段：自动化测试，已建立 51 项测试，当前全部通过。部分测试专门验证现有游戏与 D2 规则的差异，测试通过不代表所有机制已完成。
- 第五阶段：已开始修复有独立复现依据的明确问题；其余规则差异保持不动，等待确认属于 D2 原版还是 Dragonfall 自定义。
- 第六阶段：已建立 `audit/run-audit.js` 与 Windows `audit/run-audit.bat` 一键回归入口；新增职业/技能/装备数据后可重复扫描与测试。当前不是文件保存时自动触发，也未接入 CI。

## 依赖关系概览

```text
角色创建/职业基准 ──┬──> 基础属性/等级成长 ──> 生命/法力/耐力
                   ├──> 装备需求校验
                   └──> 职业技能树/被动

装备/护符/套装 ────┬──> 固定属性与百分比属性 ──> recalcStats()
符文/宝石/孔位 ────┤                         ├──> 人物面板
符文之语 ──────────┤                         ├──> 攻击伤害/命中
套装阶段/全套 ─────┘                         └──> 受击减伤/抗性

技能等级/协同/光环 ──> cast*Skill() ──> playerHit() ──> 敌方生命/状态
敌人防御/抗性/免疫 ────────────────────────┘
敌人攻击/元素类型 ──> incomingDamage() ──> 玩家生命/法力/吸收

存档/读档 ──> restore() ──> recalcStats() ──> 人物派生值刷新
装备穿脱 ──> equipItem()/unequipItem() ──> recalcStats()
```

该图是当前源代码数据流的抽象，不代表所有属性都已正确接入每一条链路。

## 目前可复现的问题

| ID | 模块 | 当前实测 | 规则对照/影响 | 状态 |
|---|---|---|---|---|
| DF-AUD-001 | 职业技能加成 | Amazon 装备 `paladinSkills +3` 后旧代码 `player.allSkills = 3` | 职业技能词缀泄漏到非圣骑士 | 已修复并回归通过 |
| DF-AUD-002 | 抗性 overcap | 旧代码火抗 +120、噩梦惩罚 40，实际有效抗性 35 | D2 参考为 min(75,120-40)=75 | 已修复并回归通过；保留 Dragonfall 的难度惩罚配置 |
| DF-AUD-003 | 地狱抗性惩罚 | 当前数组为 `[0,40,65]`，火抗 75 在地狱为 10 | D2 LoD Hell 惩罚为 -100，参考结果 -25 | 已复现的规则差异；65 可能是 Dragonfall 自定义值 |
| DF-AUD-004 | Critical/Deadly Strike | 50%+50% 被直接相加为 100%，触发倍率 1.8 | D2 合并概率 75%，物理伤害翻倍且只触发一次 | 已复现，需确认是否自定义 |
| DF-AUD-005 | Crushing Blow | 普通怪 1000 HP，普通伤害 100、CB 100%，总伤害为 325 | D2 单人近战普通怪参考为 250 CB + 100 普通伤害 = 350 | 已复现，需补目标类型/远程分类 |
| DF-AUD-006 | 异常输入边界 | 旧代码极端负数装备属性可使 maxHp 小于 0 | 资源上限/防御必须有合法下限 | 已修复并回归通过 |
| DF-AUD-007 | 武器 ED 分类 | 旧模型把武器 ED 与非武器 ED 合并相加 | D2 武器 ED 与非武器 ED 分阶段相乘 | 已修复并回归通过 |
| DF-AUD-008 | FHR/FBR/格挡/速度 | FHR/FBR 有显示/数据入口；格挡按直接概率且 65% 封顶；IAS/FCR 使用连续系数 | D2 主要使用职业/动作帧断点；格挡需盾牌、职业因子、敏捷、等级 | 需要确认 Dragonfall 是否保留自定义即时战斗 |
| DF-AUD-009 | 装备需求降低 | 旧代码未应用装备自身 `requirementsPct` | D2 需求降低属性应参与该装备需求判定 | 已修复并回归通过 |
| DF-AUD-010 | 元素暴击 | 纯火焰基础 100 + 附加火焰 50，暴击 100% 时当前伤害 270 | D2 物理暴击不应加倍独立元素伤害 | 已复现，待修复 |
| DF-AUD-011 | 未消费属性 | 142 个词缀键中 50 个未找到直接运行消费点 | 可能是未实现、展示项、折入底材或动态调度 | 逐字段复核中 |
| DF-AUD-016 | 技能面板/实战伤害 | player.damage=100 时，56 个可比较伤害区间中 42 项超出宽松阈值；player.damage=0 时为 25 项 | 需确认每个技能面板范围、每秒伤害、单发/多发和实战伤害的单位关系 | 待逐技能核实 |
| DF-AUD-012 | 装备需求属性依赖 | 旧代码只使用角色基础力量/敏捷，忽略其他已装备属性与套装奖励 | D2 装备需求依赖其他已装备属性，但不依赖自身词缀 | 已修复并回归通过 |
| DF-AUD-013 | 职业技能/技能树加成 | 13 项技能树词缀、软技能等级和职业技能等级存在遗漏/重复 | 有效技能等级应按职业、技能树和全技能分层汇总；协同仍用硬点 | 已修复并回归通过 |
| DF-AUD-014 | 技能伤害协同 | 七职业 161 条可识别的伤害百分比/每级协同未完整接入实际伤害 | 按来源技能硬点等级计算，混合伤害分量分开处理 | 已接入并回归通过 |
| DF-AUD-015 | 非伤害技能协同 | 生命、吸收、持续时间、数量、范围、攻击等级、防御等 163 条协同行尚未完整接入 | 必须按技能效果分别实现，不可用伤害倍率代替 | 待实现/核实 |
| DF-AUD-017 | Aldur's Rhythm | 初步审计将 +200% Damage to Demons 误读为 weapon ED | 按官方条目保留对恶魔/亡灵伤害字段；完整套装 +350% ED 属于 off-weapon | 已撤销误判并回归通过 |
| DF-AUD-018 | 当前资源刷新 | 当前 HP/Mana 为 0 时旧代码用 `||` 误判并补满 | 0 是有效资源值，换装/重算不得自动补满 | 已修复并回归通过 |
| DF-AUD-019 | 装备属性聚合 | 6 个词缀键在聚合列表重复，导致装备属性翻倍 | 每个来源字段只累计一次 | 已修复并回归通过 |

人物字段注册表见 `player-field-registry.md`（194 个字段全部分类）；主要计算链路与刷新依赖见 `dependency-graph.md`；装备词缀注册表见 `field-registry.json`（142 个字段）；未找到直接消费者的 50 个候选见 `unconsumed-stat-candidates.json`。问题记录见 `issues.json`。

## 已运行的自动化测试

当前 51 项测试覆盖：

- 7 职业技能树 ID、数量、前置关系。
- 32 套、127 件套装部件的基本数据完整性。
- 10 项符文之语的符文 ID 与部位约束。
- 7 类宝石、4 种镶嵌位置、5 阶宝石数据。
- 符文/宝石按部位效果、符文之语识别与属性接入。
- Dragonfall 角色资源、伤害、防御公式。
- D2 命中率、格挡、抗性、武器 ED、Critical/Deadly Strike、Crushing Blow 参考公式。
- 实际游戏代码与独立公式的差分复现。
- 装备替换/卸下后的派生属性刷新。
- 职业技能加成隔离、抗性 overcap 保留、装备自身需求折扣、其他装备/镶嵌/套装力量与敏捷需求依赖。
- 500 组固定 seed 随机装备快照，核心派生字段保持有限数值。
- 负数/零值资源边界、当前资源为 0 时换装刷新不补满。
- 装备聚合字段唯一性扫描，防止同一词缀重复累计。
- 装备需求折扣、技能暴击元素分量和装备数据边界差分。
- 极端负数装备输入、资源为零及防御下限边界修复。

运行命令：

```bash
node audit/scan-project.js
node audit/skill-cast-probe.js
node audit/synergy-coverage.js
node audit/skill-panel-diff.js
node --test audit/tests/*.test.js
```

## 外部规则来源

本审计将下列来源用于 D2 LoD 机制参考；具体公式若存在版本差异，将在规则登记中注明，不混同 D2R 与 LoD。

- Blizzard Arreat Summit，角色攻击/命中与伤害属性：<https://classic.battle.net/diablo2exp/basics/characters.shtml>
- Blizzard Arreat Summit，抗性：<https://classic.battle.net/diablo2exp/basics/resistances.shtml>
- Blizzard Arreat Summit，难度惩罚：<https://classic.battle.net/diablo2exp/basics/difficulty.shtml>
- Amazon Basin，格挡公式：<https://www.theamazonbasin.com/wiki/index.php/Blocking>
- Amazon Basin，Crushing Blow：<https://www.theamazonbasin.com/wiki/index.php/Crushing_Blow>
- Amazon Basin，装备需求降低：<https://www.theamazonbasin.com/wiki/index.php/Requirements>
- Arreat Summit，Critical Strike / Deadly Strike：<https://classic.battle.net/diablo2exp/items/magic.shtml>
- D2Runewizard，物理伤害分阶段计算：<https://d2runewizard.com/articles/mechanics/damage-calculation>
- D2Runewizard，Crushing Blow：<https://d2runewizard.com/articles/mechanics/crushing-blow>
- Wowhead，FCR/IAS/FHR/FBR 断点参考：<https://www.wowhead.com/diablo-2/guide/breakpoints-by-class-fcr-ias>

## 尚未完成

- 已扫描 194 个 player 字段并全部分类；142 个装备/套装词缀字段已登记，其中 50 个未找到直接消费者的候选仍需人工追踪动态消费者。
- 尚有 163 条非伤害/非数值协同和 7 条格式不明确的伤害协同行待核实/实现。
- 已对 210 个技能施放入口做自动探针；但尚未完成每个技能的面板数值与实际伤害/持续时间/召唤物属性逐项数值对照。
- 尚未完成所有暗金、套装、词缀、符文之语逐件词缀的 D2 来源对照。
- 尚未完成元素技能伤害、抗性穿透、免疫破除、IAS/FCR/FHR/FBR 动作帧的完整规则表。
- 已修复 DF-AUD-001、002、006、007、009、012、013、014、018、019；DF-AUD-017 已通过官方来源撤销误判。Critical/Deadly Strike、Crushing Blow、Hell 惩罚 65 等差异尚未更改，以免把 Dragonfall 自定义规则误改成 D2。
- 未进行浏览器或 iPhone Safari 真机测试。
