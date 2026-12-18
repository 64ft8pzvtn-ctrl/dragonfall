# 装备属性消费路径复核清单

静态扫描覆盖 142 个装备/套装属性键。当前有 50 个键未发现明确的直接运行消费者。它们是“待逐项复核”列表，不是自动判定的 50 个 Bug；某些效果可能通过动态索引、特殊技能调度、底材预先计算或仅作为展示数据存在。

## 2.19 已接入的技能树加成

本版已将下列 13 个技能树加成字段接入职业技能有效等级计算，并加入回归测试：

- Amazon：`amazonPassiveMagicSkills`、`amazonBowSkills`
- Assassin：`assassinShadowDisciplines`
- Barbarian：`barbarianWarcries`、`barbarianCombatSkills`
- Necromancer：`necromancerSummoningSkills`、`necromancerPoisonBoneSkills`、`necromancerCurses`
- Druid：`druidElementalSkills`、`druidShapeShiftingSkills`
- Paladin：`paladinDefensiveAuraSkills`、`paladinCombatSkills`
- Sorceress：`fireSkills`

同时统一了 Necromancer / Sorceress 职业技能加成的计入方式，修正 Barbarian 技能等级中职业技能加成重复计入，并让 Amazon / Assassin / Barbarian 的被动技能等级读取适用的软技能加成。Sorceress 已激活的 Mastery 等被动等级会在装备变更后刷新。

## 尚未发现直接消费者的字段

### 触发技能与命中效果

`attackerTakesLightning`、`chainLightningChance`、`chainLightningWhenStruck`、`chargedBoltChance`、`chargedBoltWhenStruck`、`enchantWhenStruck`、`frostNovaChance`、`frostNovaOnStrike`、`glacialSpikeChance`、`glacialSpikeWhenStruck`、`holyBoltChance`、`holyBoltOnStrike`、`iceBlastChance`、`iceBlastOnStrike`、`novaChance`、`novaWhenStruck`、`staticFieldChance`、`staticFieldWhenStruck`、`weakenChance`、`weakenOnStrike`。

### 技能伤害、抗性和跨职业技能

`coldAbsorbPerLevel`、`coldDuration`、`coldMastery`、`coldSkillDamage`、`enemyFireResist`、`enemyLightningResist`、`fireBall`、`fireMastery`、`fireWall`、`lightningMastery`、`magicArrow`、`magicDamage`、`meteor`、`poisonSkillDamage`。

### 防御、移动、资源和控制效果

`blindTarget`、`enhancedDefense`、`fasterBlockRate`、`freezeTarget`、`increasedChanceBlock`、`indestructible`、`meleeDefense`、`missileDefense`、`openWounds`、`preventMonsterHeal`、`runSpeed`、`slowTarget`、`staminaDrainPct`、`staminaRegen`、`staminaRegenPerLevel`、`teleportCharges`。

## 重点复核原则

1. 追踪每个属性的来源、装备槽位和实际消费者。
2. 如果它是数据展示项，明确标记为 `display-only`，不要假装已经生效。
3. 如果它应当生效但没有消费者，登记为缺陷并建立独立预期测试。
4. 如果数值已折入底材/最终值，登记为 `baked-in`，避免二次计算。
5. 不得因为字段没有直接消费者就删除装备数据；所有旧属性字段必须保留以兼容存档。
