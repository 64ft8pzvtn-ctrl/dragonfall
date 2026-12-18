# 2.19 职业技能与协同加成审计

## 技能施放覆盖

- 7 个职业 × 30 个技能 = 210 个技能条目。
- 自动化施放探针已逐个调用实际职业施放入口。
- 210/210 无运行时异常，且每项至少观察到一次效果（命中、投射物、召唤物、光环/增益、被动状态或敌人状态变化）。
- 探针输出 `skill-cast-probe.json`，记录技能说明、协同文本、面板文本、实际命中输入、投射物伤害/元素、召唤物和状态变化。

注意：探针证明技能入口可运行，不证明每个技能的伤害公式、冷却、范围、持续时间和显示数值已经正确。

## 协同文本覆盖

- 210 个技能中，107 个含协同文本。
- 共提取 331 条协同行。
- 161 条属于可识别的“百分比伤害 / 每级”格式，已由独立协同解析器按来源技能硬点等级计算，并接入七职业技能施放伤害链。
- 7 条伤害相关行仍未自动解析：1 条 Holy Bolt 独立伤害分量，6 条缺少 `per Level` 或格式不完整的冰冷伤害描述。
- 163 条属于非伤害协同、非数值说明或其他效果（生命、吸收、持续时间、攻击等级、防御、投射物数量/范围等），仍需逐项实现或标记为待核实。

详细列表见 `synergy-coverage.json`。

## 2.19 已完成的协同相关修改

- 伤害协同现在按技能自身 `synergy` 数据读取来源技能等级；协同只使用硬点等级，装备提供的软技能等级不会错误地再次增加协同。
- Amazon、Assassin、Barbarian、Necromancer、Paladin、Druid、Sorceress 七个职业均接入伤害协同解析。
- 支持 Fire/Cold/Lightning/Poison/Physical/Magic/Elemental 伤害类型、多个来源技能、斜杠分组、平均持续火焰伤害和复合文本中的伤害子句。
- Fist of the Heavens 将 Holy Bolt 伤害与 Lightning 伤害分开计算，避免把 Holy Bolt 的协同错误地套到闪电部分。
- 通过七职业协同硬点案例和 Fist of the Heavens 双伤害分量测试。

## 待核实与待实现

- `Holy Bolt: +15% Holy Bolt Damage per Level` 已在 Fist of the Heavens 的 Holy Bolt 投射物分量单独接入；仍需和 D2 原版数值/实际技能说明交叉核对。
- Sorceress Ice Blast / Glacial Spike / Blizzard 的若干 `+5% / +8% Cold Damage` 行没有 `per Level`，不能擅自解释为每硬点还是固定加成。
- Bone Armor / Bone Wall / Bone Prison 的生命与吸收协同。
- Golem / Skeleton / Revive 的生命、伤害和数量协同。
- Amazon Decoy / Valkyrie 的生命协同、Freezing Arrow / Ice Arrow 的冻结长度协同、Penetrate 的攻击等级加成。
- Assassin Fire Blast / Shock Web / Charged Bolt Sentry / Death Sentry 的导弹、Bolt、Shot 数量协同；Wake of Fire 的范围协同。
- Barbarian Battle Command、Battle Orders、Shout、War Cry 的持续时间协同。
- Paladin Prayer 对 Holy Bolt / Cleansing / Meditation 的治疗协同，Defiance 对 Holy Shield 的防御协同，Sanctuary 的击退/魔法伤害效果。
- Druid 召唤物生命/伤害协同、Lycanthropy 和形态持续时间协同。
- Sorceress 冰甲持续时间、冻结长度和被击反伤协同。

未完成的非伤害协同不应显示为已生效。相关装备与技能数据保留，后续按机制建立独立测试。
