# Dragonfall 2.19 数值依赖关系图

本图根据当前 `game.js` 实际调用关系整理。它描述“数据如何流动”，不表示每一条链路都符合 Diablo II LoD。

## 1. 人物基础成长

```text
职业基准 classes[classId]
  + 人物等级 player.level
  + 已分配属性 player.str/dex/vit/ene
  + 装备/镶嵌/套装属性 gear.str/dex/vit/ene
      ├─> 装备需求校验
      ├─> 最大生命 / 最大法力 / 最大耐力
      ├─> 防御 / 格挡相关派生值
      └─> Dragonfall 自定义物理伤害属性贡献
```

主要入口：`recalcStats()`、`canEquipItem()`。

## 2. 资源上限与当前资源

```text
职业成长 + 等级 + VIT/ENE + 装备固定值 + 百分比生命/法力
  └─> maxHp / maxMana / maxStamina
        └─> 当前 hp / mana / stamina clamp 到 [0, max]
```

当前值为 0 是合法状态，不允许在 `recalcStats()` 中被当作“未初始化”而自动补满。最大生命至少为 1；最大法力、耐力至少为 0。

## 3. 物理武器伤害

```text
武器底材平均伤害
  └─> weapon ED（武器本身、武器孔位、武器符文之语）
        └─> 加武器平伤
              + 非武器平伤 / Dragonfall 属性贡献
                └─> off-weapon ED（防具、护符、套装全局奖励等）
                      └─> player.damage（向下取整）
```

`damagePerLevel` 当前按平伤加入 off-weapon 阶段；双持武器仍有待确认问题，当前实现会把两把武器的平均伤害合并。

## 4. 命中与防御

```text
角色等级 + Attack Rating + 装备 AR + 被动/技能/光环
  + 敌方等级 + Defense + 降防效果
    └─> playerHit() 命中判定

玩家敏捷 + 防具/盾牌 Defense + Shout/Defiance
  └─> player.armor
```

当前 Dragonfall 的 Chance to Hit 与 D2 LoD 参考公式分开登记；Defense 当前还参与部分受击伤害减免，属于自定义规则候选。

## 5. 抗性

```text
装备抗性 + 全抗 + 任务奖励 + 光环/药剂
  └─> 原始抗性（保留 overcap）
        - 当前难度惩罚（Dragonfall: 0 / 40 / 65）
        - 敌方抗性穿透/降低抗性
          └─> 抗性上限 clamp
                └─> 元素伤害结算
```

Dragonfall 地狱惩罚 65 与 D2 LoD -100 不同，保留为自定义规则，未擅自改动。

## 6. 有效技能等级

```text
技能硬点等级
  + All Skills
  + 当前职业 Class Skills
  + 当前职业对应 Skill Tree Bonus
    └─> 有效技能等级
          ├─> 主动技能伤害/消耗/持续时间
          └─> 被动技能等级与被动效果
```

协同加成另走独立链路：**只读取来源技能硬点等级**，不把装备软技能等级计入协同。

## 7. 技能伤害与协同

```text
技能有效等级
  + 目标技能 synergy 文本
  + 来源技能硬点等级
  + 对应伤害类型（Fire/Cold/Lightning/Poison/Physical/Magic/Elemental）
    └─> 技能协同倍率
          └─> cast*Skill() 实际施放
                └─> playerHit() / projectile / summon / aura
```

当前已接入可解析的伤害百分比/每级协同；生命、吸收、持续时间、数量、范围、攻击等级、防御等非伤害协同尚未完整接入。

## 8. 攻击速度、施法速度、恢复与格挡

```text
装备 IAS + 职业/技能攻击速度修正 ──> attackSpeed ──> 当前攻击间隔
装备 FCR ──> castSpeed ──> 当前施法冷却系数
FHR / FBR ──> 数据/面板字段（动作帧断点尚未实现）
盾牌基础格挡 + 格挡词缀 ──> blockChance ──> incomingDamage()
```

IAS/FCR 当前采用连续系数，不是 D2 LoD 职业/动作帧断点；FHR/FBR 仍有待实现或规则确认。

## 9. 装备、镶嵌、符文之语与套装

```text
装备基础 stats
  + socketBonus(镶嵌宝石/符文)
  + runeword 识别结果
  + 套装单件/阶段/全套奖励
  + 护符/任务奖励
    └─> gear 聚合
          └─> recalcStats()
                ├─> 人物最终属性
                ├─> 有效技能等级/技能树等级
                ├─> 武器 ED / 非武器 ED
                └─> 抗性/资源/防御/命中等派生值
```

装备替换/卸下、读档恢复均应重新计算；测试已覆盖一部分换装与存档场景。

## 10. 触发效果与条件状态

```text
装备触发词缀 / 技能被动 / 光环
  └─> 攻击命中、受到攻击、击杀、召唤、定时更新等事件
        └─> 状态、投射物、召唤物、资源变化
```

`attackerTakesLightning`、`on-strike`、`when-struck`、`teleportCharges` 等 50 个候选词缀尚需逐项追踪；不能因为数据存在就认定战斗中已生效。

## 11. 关键刷新点

- 装备穿戴/卸下：`equipItem()` / `unequipItem()` → `recalcStats()`。
- 镶嵌/符文之语：更新装备 socket 状态后 → `recalcStats()`。
- 角色升级：等级/属性点更新后 → `recalcStats()`。
- 技能学习/重置：更新硬点等级后，技能有效等级与被动应重新读取。
- 读档：`restore()` → `recalcStats()`。

## 12. 当前尚未闭合的链路

1. 50 个未找到直接消费者的装备属性候选。
2. 163 条非伤害/非数值技能协同，以及 7 条格式不明确的伤害协同。
3. 210 技能中 56 个面板伤害范围可比较项的逐技能单位核实。
4. Critical/Deadly Strike 与 Crushing Blow 的原版/自定义规则决策。
5. FHR/FBR/IAS/FCR 的动作帧断点与双持武器攻击结算。
6. 免疫破除、抗性穿透、触发技能和跨职业技能的完整事件链。
