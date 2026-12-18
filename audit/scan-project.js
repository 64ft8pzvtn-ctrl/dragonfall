#!/usr/bin/env node
'use strict';
// Static inventory generator. It does not execute or import the game runtime.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const lines = source.split(/\r?\n/);
const lineOf = (offset) => source.slice(0, offset).split('\n').length;
const playerFields = new Map();
const playerRe = /\bplayer\.([A-Za-z_$][\w$]*)/g;
for (const m of source.matchAll(playerRe)) {
  const field = m[1], line = lineOf(m.index);
  const tail = source.slice(m.index + m[0].length, m.index + m[0].length + 32);
  const write = /^\s*(?:\+\+|--|(?:\+|-|\*|\/|%|\|\||&&|\?\?)?=)/.test(tail);
  if (!playerFields.has(field)) playerFields.set(field, { reads: [], writes: [] });
  const row = playerFields.get(field);
  (write ? row.writes : row.reads).push(line);
}
const statKeys = new Set();
for (const m of source.matchAll(/\bstats\s*:\s*\{([^}]*)\}/gs)) {
  for (const k of m[1].matchAll(/(?:^|[,\s])([A-Za-z_$][\w$]*)\s*:/g)) statKeys.add(k[1]);
}
// itemStats label registry also lists keys that appear only in set partial/full bonuses.
const labelObject = source.match(/function itemStats\(it\)\{const labels=\{([^}]*)\}/s);
if (labelObject) for (const k of labelObject[1].matchAll(/(?:^|[,\s])([A-Za-z_$][\w$]*)\s*:/g)) statKeys.add(k[1]);
const skillArrays = {};
for (const name of ['AMAZON_SKILL_IDS','BARBARIAN_IDS','ASSASSIN_IDS','NECROMANCER_IDS','PALADIN_IDS','DRUID_IDS','SORCERESS_IDS']) {
  const m = source.match(new RegExp(`const\\s+${name}\\s*=\\s*(\\[[^;]+?\\]);`, 's'));
  skillArrays[name] = m ? [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1]) : [];
}
const functionLocations = {};
for (const m of source.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)) functionLocations[m[1]] = lineOf(m.index);
const classify = (field) => {
  const groups = {
    '基础属性与资源': ['str','dex','vit','ene','level','xp','nextXp','statPoints','skillPoints','hp','maxHp','mana','maxMana','stamina','maxStamina','baseStats','resourceBase'],
    '面板派生属性': ['damage','armor','hpRegen','manaRegen','attackSpeed','castSpeed','fasterHitRecovery','fasterBlockRate','critChance','attackRating','attackRatingPct','blockChance','allSkills','allResist','fireResist','coldResist','lightningResist','poisonResist','maxFireResist','maxColdResist','maxLightningResist','maxPoisonResist'],
    '伤害与特殊攻击': ['damageReduction','flatDamageReduction','magicDamageReduction','damageTakenToMana','lifeSteal','manaSteal','deadlyStrike','crushingBlow','lifeOnKill','manaOnKill','damageToDemons','damageToUndead','targetDefensePct','ignoreDefense','fireDamage','coldDamage','lightningDamage','poisonDamage','poisonDuration','freezePower','freezeResist','cannotBeFrozen','openWounds'],
    '技能等级/职业加成': ['amazonSkillRanks','assassinSkillRanks','barbarianSkillRanks','necromancerSkillRanks','druidSkillRanks','paladinSkillRanks','sorceressSkillRanks','amazonSkills','assassinSkills','barbarianSkills','necromancerSkills','druidSkills','paladinSkills','sorceressSkills','allSkills'],
    '临时战斗状态': ['attack','attackDuration','arcanePower','arcanePowerTimer','armorBuff','armorBuffTimer','auraPower','auraTimer','dodgeTimer','transformPower','transformTimer','shoutPower','shoutTimer','boneArmorAbsorb','boneArmorTimer','cycloneArmor','cycloneArmorTimer','energyShieldAbsorb','energyShieldTimer','lifeTapTimer','feralRageTimer','hungerTimer','maulTimer','trapPower','trapTimer','summonPower','summonTimer','armageddonTimer','battleCommandTimer','battleOrdersBonus','battleOrdersTimer','berserkMagicBonus','berserkTimer','bleedTick','druidAuraClock','druidSolarClock','druidVineClock','fireClawTimer','frenzyStacks','hurricaneTimer','hydraClock','hydraPower','hydraTimer','moveBuff','moveSpeedBonus','poisonDaggerPower','poisonDaggerTimer','portalGrace','runewordTeleportCD','summonClock','thunderstormClock','thunderstormPower','thunderstormTimer','statusBleed','statusSlow'],
    '职业技能/被动/光环': ['barbarianMastery','druidAuraPower','druidDamageAura','druidForm','druidLycanthropy','druidLycanthropyLife','druidOakLifeBonus','druidReflect','enchantDamage','enchantTimer','necroPassiveName','necroPassiveTimer','paladinAura','paladinAuraHeal','passiveSkillBuffTimer','passiveSkillName','passiveSkillRank','sorceressPassiveRanks','skillTreeBonuses','fireSkills'],
    '召唤物/陷阱/同伴': ['assassinCharges','companions','druidMinions','necroMinions','trapElement','trapPulse','trapShots','trapX','trapY'],
    '装备与战斗修正': ['allResistScrolls','convictionAura','attackerTakesDamage','attackRatingVsDemons','damagePct','defianceAura','fanaticismAura','goldFind','knockback','lightRadius','magicFind','maxLifePct','maxManaPct','offWeaponDamagePct','weaponDamagePct','poisonDurationReduction','resistAll','teleport'],
    '佣兵光环/派生属性': ['mercAuraArmor','mercAuraDamage','mercAuraRegen'],
    '角色元数据/存档': ['baseMaxHp','baseMaxMana','classDataVersion','classId','druidBaseMaxHp'],
    '任务/进度/经济': ['gold','questLifeBonus','questAllResistBonus','hasHoradricCube','hasHoradricStaff','hasKhalimWill','freeRogueVoucher','imbueTokens','socketQuestTokens'],
    '位置/动画/UI': ['x','y','facing','frame','animState','animClock','dead','setBonusText','setCount','setCounts']
  };
  for (const [label, fields] of Object.entries(groups)) if (fields.includes(field)) return label;
  return '待分类（扫描发现）';
};
const registry = [...playerFields.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([field, usage]) => ({
  field, category: classify(field), readLines: [...new Set(usage.reads)].sort((a,b)=>a-b), writeLines: [...new Set(usage.writes)].sort((a,b)=>a-b),
  readCount: usage.reads.length, writeCount: usage.writes.length
}));
const aggregateMatch = source.match(/for\(const k of \[([^\]]+)\]\)\{const v=it\.stats/);
const aggregateLine = aggregateMatch ? aggregateMatch[1] : '';
const aggregateKeys = [...aggregateLine.matchAll(/'([^']+)'/g)].map(m=>m[1]);
const aggregateCounts = {}; for (const key of aggregateKeys) aggregateCounts[key] = (aggregateCounts[key] || 0) + 1;
const duplicateAggregationKeys = Object.entries(aggregateCounts).filter(([,count])=>count>1).map(([field,count])=>({field,count}));
const statUsage = [...statKeys].sort().map(field => {
  const re = new RegExp('\\b' + field.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&') + '\\b', 'g');
  const locations = [...source.matchAll(re)].map(m=>lineOf(m.index));
  const playerLocations = [...source.matchAll(new RegExp('\\bplayer\\.' + field + '\\b','g'))].map(m=>lineOf(m.index));
  const gearLocations = [...source.matchAll(new RegExp('\\bgear\\.' + field + '\\b','g'))].map(m=>lineOf(m.index));
  const itemStatLocations = [...source.matchAll(new RegExp('\\b(?:it|item)\\.stats\\?\\.' + field + '\\b','g'))].map(m=>lineOf(m.index));
  const labelLine = lines.findIndex(line => line.includes('function itemStats(') && line.includes(field)) + 1;
  return {field, occurrences:locations.length, lines:[...new Set(locations)].sort((a,b)=>a-b), playerLines:[...new Set(playerLocations)].sort((a,b)=>a-b), gearLines:[...new Set(gearLocations)].sort((a,b)=>a-b), itemStatLines:[...new Set(itemStatLocations)].sort((a,b)=>a-b), explicitAggregateList:aggregateKeys.includes(field), itemLabelLine:labelLine || null, likelyNeedsConsumerReview:playerLocations.length===0 && gearLocations.length===0 && itemStatLocations.length===0};
});
const result = {
  generatedAt: new Date().toISOString(),
  source: 'game.js',
  sourceBytes: Buffer.byteLength(source),
  sourceLines: lines.length,
  playerFieldCount: registry.length,
  unclassifiedPlayerFieldCount: registry.filter(x => x.category.startsWith('待分类')).length,
  playerFields: registry,
  equipmentStatKeys: [...statKeys].sort(),
  aggregateKeyCount: aggregateKeys.length,
  duplicateAggregationKeys,
  statUsage,
  skillIds: skillArrays,
  skillCounts: Object.fromEntries(Object.entries(skillArrays).map(([k,v])=>[k,v.length])),
  functionLocations,
  projectFiles: fs.readdirSync(root).filter(x => !['.git','node_modules'].includes(x)).sort()
};
fs.mkdirSync(path.join(__dirname, 'reports'), {recursive:true});
const reportDir=path.join(__dirname,'reports');
fs.writeFileSync(path.join(reportDir, 'field-registry.json'), JSON.stringify(result, null, 2));
const unconsumed=statUsage.filter(x=>x.likelyNeedsConsumerReview).map(x=>({...x,status:'no-direct-runtime-consumer-found',note:'静态扫描未找到直接 player.field / gear.field / item.stats.field 运行消费；可能是数据展示、动态索引、预先折入底材或未实现机制，需人工追踪。'}));
fs.writeFileSync(path.join(reportDir,'unconsumed-stat-candidates.json'),JSON.stringify(unconsumed,null,2));
const grouped={};for(const row of registry)(grouped[row.category]??=[]).push(row);
let fieldDoc=`# Dragonfall 2.19 人物字段注册表\n\n静态扫描结果：**${result.playerFieldCount} 个 player 字段，${result.unclassifiedPlayerFieldCount} 个未分类；${result.equipmentStatKeys.length} 个装备/套装词缀字段；7 职业各 30 个技能 ID。**\n\n每项后面列出代码读写行号（行号以本次 \`game.js\` 为准）。本表覆盖人物派生属性、临时状态、召唤物、职业被动、任务与 UI 状态。\n`;
for(const [category,items] of Object.entries(grouped)){fieldDoc+=`\n## ${category}（${items.length}）\n\n`;for(const row of items)fieldDoc+=`- \`${row.field}\` — 读 ${row.readLines.length?row.readLines.join(','):'—'}；写 ${row.writeLines.length?row.writeLines.join(','):'—'}\n`;}
fs.writeFileSync(path.join(reportDir,'player-field-registry.md'),fieldDoc);
console.log(JSON.stringify({playerFieldCount:result.playerFieldCount, unclassifiedPlayerFieldCount:result.unclassifiedPlayerFieldCount, equipmentStatKeyCount:result.equipmentStatKeys.length, unconsumedStatCandidates:unconsumed.length, duplicateAggregationKeys, skillCounts:result.skillCounts, functionCount:Object.keys(functionLocations).length}, null, 2));
