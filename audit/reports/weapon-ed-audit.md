# 武器 ED 与非武器 ED 审计

## 原计算问题

旧版 `recalcStats()` 将所有装备 `damagePct` 合并成一个 `gear.damagePct`，并直接乘在总伤害上。这样会把武器 ED 与盔甲、头盔、套装、护符等非武器 ED 相加，丢失 D2 的分阶段计算顺序。

## 2.19 计算链

1. 武器底材伤害取当前装备武器 `weaponDamage` 区间的平均值。
2. 只对武器槽位上的 `damagePct` 和武器孔位/符文之语 ED 应用 weapon ED。
3. 加入武器平伤、非武器平伤及 Dragonfall 当前的力量/敏捷伤害贡献。
4. 对合计值应用非武器 ED：非武器装备、套装阶段/全套奖励、护符及非武器孔位/符文之语 ED。
5. 最后按 Dragonfall 当前规则向下取整。

Dragonfall 仍保留其自定义力量/敏捷伤害贡献系数；本次修复只将 ED 来源与顺序拆开，不擅自改动属性伤害系数。

## 已确认的数据修复

- Aldur's Rhythm：官方条目为 `+200% Damage to Demons`、`+50% Damage to Undead` 和 `Adds 40-62 Damage`，没有 `+200% weapon ED`；当前保留正确的伤害类型字段，不增加 weapon ED。
- Aldur's Watchtower 完整套装：`+350%` ED 是 off-weapon ED。Blizzard Arreat Summit 明确说明这 350% 来自完整套装而非武器，因此不会错误并入 weapon ED。

## 自动测试

- 100 底材武器 +100% weapon ED +50% off-weapon ED，预期 300，旧模型为 250。
- 同时加入武器平伤 10、非武器平伤 20，预期 345。
- Grief 武器符文之语 ED 归入 weapon ED。
- Fortitude 盔甲符文之语 ED 归入 off-weapon ED。
- Aldur's Rhythm 的 +200% Damage to Demons 与 Aldur 完整套装 +350% off-weapon ED 分开登记。

## 尚待审计

- 双持武器当前仍将两把武器平均伤害合并到 `weaponBaseDamage`；D2 双持攻击应按攻击动作/武器分别结算，尚未完成。
- 每一件暗金、套装和符文之语的 weapon ED 数据仍需与 LoD 原版条目逐件对照；本次只修复已证实的 Aldur's Rhythm 漏项。
