# Dragonfall 2.21 技能前置关系专项审计

## 发现的根本问题

六个职业（Amazon、Assassin、Barbarian、Paladin、Druid、Sorceress）的数组名为 `POSTREQ`，内容表示某技能后续解锁哪些技能，即有向边 `A -> B` 表示 B 需要先学 A；但旧代码把 `POSTREQ[i]` 直接赋给当前技能的 `prereq`，方向完全相反。结果会出现 Firestorm（等级 1）被错误要求先学习 Molten Boulder（等级 6）等不可能的学习顺序。

Necromancer 的旧数组并非同一种统一的出边表，不能套用六职业的反转方式。2.21 改为按技能名称登记明确的 D2R 前置列表，避免混合格式导致二次反转。

## 规则与关键修正

- Druid Firestorm：等级 1，无前置。
- Druid Molten Boulder：等级 6，前置 Firestorm。
- Druid Fissure：等级 12，前置 Molten Boulder。
- Necromancer Skeleton Mastery：前置 Raise Skeleton；Raise Skeleton 本身无前置。
- Necromancer Revive：前置 Raise Skeletal Mage、Iron Golem。
- Necromancer Poison Explosion：前置 Poison Dagger、Corpse Explosion。
- Necromancer Lower Resist：前置 Life Tap、Decrepify。
- Necromancer Bone Prison：前置 Bone Wall、Bone Spear。

## 自动化验证

新增 `audit/tests/skill-prerequisites.test.js`，逐一读取七职业的 30 个技能 ID、名称、等级与运行时前置关系，检查：

1. 每职业 30 项，技能 ID 与名称数量匹配。
2. 每个前置 ID 都存在，不得自我依赖。
3. 前置技能与目标技能位于同一技能树。
4. 前置技能需求等级不得高于目标技能等级。
5. 前置图不得出现循环。
6. 对 Druid、Necromancer、Amazon、Sorceress、Paladin 的已核实链路进行具体断言。
7. 七个运行时技能目录都必须读取修正后的 `*_PREREQUISITES`。

完整 `node audit/run-audit.js`：82 项测试全部通过。

## 外部机制核对

技能前置规则以 Diablo II Resurrected 技能数据库为对照。数据库说明其技能页的等级、前置与协同来自游戏数据表。Druid 的 Firestorm、Molten Boulder、Fissure、Volcano、Hurricane，以及 Necromancer 的召唤、毒骨、诅咒前置关系均已对照逐项核查。

## 保留事项

- 六职业原始 `*_POSTREQ` 数据保留，运行时不再直接把它们当作 prerequisites。
- Necromancer 原始数组保留作历史数据，运行时使用 `NECROMANCER_REQUIREMENTS`。
- 本次没有改动技能伤害、技能协同数值、技能冷却或职业技能效果；只修复学习等级门槛与前置关系。
