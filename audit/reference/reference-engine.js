'use strict';

/**
 * Dragonfall audit reference engine.
 * This module is intentionally pure and has no dependency on game.js.
 * Rules are namespaced: dragonfall* reproduces currently observed project rules;
 * d2* represents independently documented Diablo II rules.
 * Never mix these namespaces in a comparison.
 */

const D2_CLASS_LEVEL_BONUS = Object.freeze({
  amazon: 5, assassin: 15, barbarian: 20, necromancer: -10,
  druid: 5, sorceress: -15, paladin: 20
});
const D2_BLOCK_FACTOR = Object.freeze({
  amazon: 25, assassin: 25, barbarian: 25, necromancer: 20,
  druid: 20, sorceress: 20, paladin: 30
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

// ---------- Dragonfall 2.18 observed rules (not D2 rules) ----------
function dragonfallResources(input) {
  const {
    classData, level = 1, resourceBase, vit = 0, ene = 0,
    gearVit = 0, gearEne = 0, gearHp = 0, gearMana = 0,
    gearStamina = 0, maxLifePct = 0, maxManaPct = 0,
    shoutLevel = 0, questLifeBonus = 0
  } = input;
  const rb = resourceBase || {
    hp: classData.hp, mana: classData.mana, stamina: classData.stamina,
    level: 1, vit: classData.vit, ene: classData.ene
  };
  const maxHpBase = rb.hp + (level - rb.level) * classData.lifePerLevel
    + (vit - rb.vit + gearVit) * classData.lifePerVit
    + gearHp + shoutLevel * 12 + questLifeBonus;
  const maxManaBase = rb.mana + (level - rb.level) * classData.manaPerLevel
    + (ene - rb.ene + gearEne) * classData.manaPerEnergy + gearMana;
  const maxStamina = rb.stamina + (level - rb.level) * classData.staminaPerLevel
    + (vit - rb.vit + gearVit) * classData.staminaPerVit + gearStamina;
  return {
    maxHp: Math.max(1, Math.round(maxHpBase * (1 + maxLifePct / 100))),
    maxMana: Math.max(0, Math.round(maxManaBase * (1 + maxManaPct / 100))),
    maxStamina: Math.max(0, maxStamina)
  };
}

function dragonfallDamage(input) {
  const { strength = 0, dexterity = 0, gearStrength = 0, gearDexterity = 0,
    weaponBaseDamage = 0, weaponDamagePct = 0, weaponFlatDamage = 0,
    offWeaponFlatDamage = 0, flatDamage = 0, offWeaponDamagePct = null,
    damagePct = 0 } = input;
  const offEd = offWeaponDamagePct === null ? damagePct : offWeaponDamagePct;
  const weapon = weaponBaseDamage * (1 + weaponDamagePct / 100) + weaponFlatDamage;
  return Math.max(1, Math.floor((weapon + offWeaponFlatDamage + flatDamage
    + strength * 1.7 + gearStrength * 1.7
    + (dexterity + gearDexterity) * 0.35) * (1 + offEd / 100)));
}

function dragonfallArmor(input) {
  const { dexterity = 0, gearDexterity = 0, gearArmor = 0,
    shoutLevel = 0, defianceAura = 0 } = input;
  return Math.max(0, Math.floor((dexterity + gearDexterity) * 0.35 + gearArmor
    + shoutLevel * 20 + defianceAura * 50));
}

function dragonfallDisplayedResist(rawResist) {
  // Fixed in the audit repair: preserve overcap; apply difficulty penalty before final cap.
  return Math.max(0, finite(rawResist));
}

function dragonfallEffectiveResist(input) {
  const { displayedResist = 0, allResist = 0, maxResistBonus = 0,
    difficultyPenalty = 0, convictionPenalty = 0, barbarianNaturalResist = 0 } = input;
  const cap = 75 + maxResistBonus;
  return clamp(displayedResist + allResist + barbarianNaturalResist
    - difficultyPenalty - convictionPenalty, -100, cap);
}

function dragonfallChanceToHit(input) {
  const { dexterity = 25, attackRating = 0, attackRatingPct = 0,
    raceAttackRating = 0, ignoreDefense = false, classPassiveBonus = 0,
    targetDefense = 70, targetDefensePct = 0, armorBreak = false } = input;
  const effectiveDefense = targetDefense * (1 - Math.min(75, targetDefensePct) / 100)
    * (armorBreak ? 0.65 : 1);
  const chance = 0.91 + (dexterity - 25) * 0.0018
    + (attackRating * (1 + attackRatingPct / 100) + raceAttackRating) * 0.00012
    + (ignoreDefense ? 0.04 : 0) + classPassiveBonus - effectiveDefense * 0.00042;
  return clamp(chance, 0.52, 0.96);
}

function dragonfallArmorMitigation(armor) {
  const a = Math.max(0, finite(armor));
  return 0.68 * (a / (a + 150));
}

function dragonfallIncomingDamage(input) {
  const { raw = 0, type = 'physical', flatDamageReduction = 0,
    magicDamageReduction = 0, armor = 0, effectiveResist = 0,
    auraReductionPct = 0, damageReductionPct = 0,
    damageTakenToManaPct = 0, absorb = 0 } = input;
  const afterFlat = Math.max(0, raw - flatDamageReduction
    - (type === 'physical' ? 0 : magicDamageReduction));
  const physicalFactor = type === 'physical' ? 1 - dragonfallArmorMitigation(armor) : 1;
  const resistFactor = type === 'physical' ? 1 : 1 - effectiveResist / 100;
  const auraFactor = 1 - Math.min(0.35, Math.max(0, auraReductionPct) / 100);
  const drFactor = 1 - Math.min(75, Math.max(0, damageReductionPct)) / 100;
  let incoming = Math.max(0, afterFlat * physicalFactor * resistFactor * auraFactor * drFactor);
  const converted = incoming * Math.min(100, Math.max(0, damageTakenToManaPct)) / 100;
  incoming -= converted;
  const absorbed = Math.min(incoming, Math.max(0, absorb));
  incoming -= absorbed;
  return { afterFlat, physicalFactor, resistFactor, auraFactor, drFactor,
    beforeConversion: afterFlat * physicalFactor * resistFactor * auraFactor * drFactor,
    converted, absorbed, finalDamage: incoming };
}


function dragonfallEffectiveAllSkills(input) {
  const { classId, allSkills = 0, classSkillBonuses = {} } = input;
  const key = ({amazon:'amazonSkills',assassin:'assassinSkills',barbarian:'barbarianSkills',
    necromancer:'necromancerSkills',druid:'druidSkills',sorceress:'sorceressSkills',paladin:'paladinSkills'})[classId];
  return allSkills + (key ? (classSkillBonuses[key] || 0) : 0);
}

function dragonfallAttackInterval(baseSeconds, attackSpeedPct) {
  return Math.max(0.24, baseSeconds / (1 + Math.max(0, attackSpeedPct) / 100));
}

// ---------- Independently documented Diablo II rules ----------
// Arreat Summit character information: Chance to Hit = 100 * AR/(AR+DR) * 2*alvl/(alvl+dlvl).
// https://classic.battle.net/diablo2exp/basics/characters.shtml
function d2ChanceToHit(input) {
  const { attackRating = 0, defense = 0, attackerLevel = 1,
    defenderLevel = 1, classId = null, classLevelBonus = null,
    min = 5, max = 95 } = input;
  const level = attackerLevel + (classLevelBonus ?? D2_CLASS_LEVEL_BONUS[classId] ?? 0);
  if (attackRating <= 0 || defense < 0 || level <= 0 || defenderLevel <= 0) return min;
  const raw = 200 * attackRating / (attackRating + defense)
    * level / (level + defenderLevel);
  return clamp(raw, min, max);
}

// LoD block formula; running reduces the result to one third.
// https://www.purediablo.com/d2wiki/Block
function d2BlockChance(input) {
  const { shieldBlock = 0, hasShield = true, classId, blockFactor = null, bonusBlock = 0,
    dexterity = 15, level = 1, running = false, cap = 75 } = input;
  if (!hasShield || level <= 0) return 0;
  const factor = blockFactor ?? D2_BLOCK_FACTOR[classId] ?? 0;
  const totalShieldBlock = shieldBlock + factor + bonusBlock;
  const standing = clamp(totalShieldBlock * (dexterity - 15) / (level * 2), 0, cap);
  return running ? Math.min(25, standing / 3) : standing;
}


function d2ReducedRequirement(baseRequirement, reductionPct = 0) {
  return Math.max(0, Math.floor(baseRequirement * (1 - clamp(reductionPct, 0, 100) / 100)));
}

function d2EffectiveResistance(input) {
  const { resistance = 0, difficultyPenalty = 0, enemyPenalty = 0,
    maxResistance = 75, absoluteCap = 95 } = input;
  return clamp(resistance - difficultyPenalty - enemyPenalty, -100,
    Math.min(absoluteCap, maxResistance));
}

// D2 physical weapon damage is staged: weapon ED first, then flat weapon damage,
// then off-weapon ED/stat/skill modifiers. Keep min/max independently until final rounding.
// https://d2runewizard.com/articles/mechanics/damage-calculation
function d2PhysicalWeaponDamage(input) {
  const { baseMin = 0, baseMax = 0, weaponEdPct = 0,
    flatMin = 0, flatMax = 0, statBonusPct = 0,
    offWeaponEdPct = 0, skillEdPct = 0, auraEdPct = 0,
    finalMultiplier = 1, round = false } = input;
  const weaponFactor = 1 + weaponEdPct / 100;
  const offWeaponFactor = 1 + (statBonusPct + offWeaponEdPct + skillEdPct + auraEdPct) / 100;
  const min = (baseMin * weaponFactor + flatMin) * offWeaponFactor * finalMultiplier;
  const max = (baseMax * weaponFactor + flatMax) * offWeaponFactor * finalMultiplier;
  return { min: round ? Math.floor(min) : min, max: round ? Math.floor(max) : max,
    weaponFactor, offWeaponFactor };
}

// Critical Strike and Deadly Strike do not add as simple independent percentages.

function d2CrushingBlowDamage(input) {
  const { currentLife = 0, attackType = 'melee', targetType = 'normal',
    players = 1, physicalResistance = 0 } = input;
  const fractions = {
    normal: attackType === 'ranged' ? 1/8 : 1/4,
    champion: attackType === 'ranged' ? 1/8 : 1/4,
    unique: attackType === 'ranged' ? 1/8 : 1/4,
    superUniqueBoss: attackType === 'ranged' ? 1/16 : 1/8,
    playerOrHireling: attackType === 'ranged' ? 1/20 : 1/10
  };
  const divisor = targetType === 'playerOrHireling' ? 1 : Math.max(1, 0.5 + 0.5 * players);
  const physicalFactor = 1 - Math.max(0, physicalResistance) / 100;
  return Math.max(0, currentLife * (fractions[targetType] ?? fractions.normal) / divisor * physicalFactor);
}

function d2CombinedCriticalChance(criticalStrikePct = 0, deadlyStrikePct = 0) {
  const cs = clamp(criticalStrikePct, 0, 100) / 100;
  const ds = clamp(deadlyStrikePct, 0, 100) / 100;
  return 100 * (cs + ds * (1 - cs));
}

module.exports = {
  D2_CLASS_LEVEL_BONUS, D2_BLOCK_FACTOR,
  dragonfallResources, dragonfallDamage, dragonfallArmor,
  dragonfallDisplayedResist, dragonfallEffectiveResist,
  dragonfallChanceToHit, dragonfallArmorMitigation, dragonfallEffectiveAllSkills,
  dragonfallIncomingDamage, dragonfallAttackInterval,
  d2ChanceToHit, d2BlockChance, d2ReducedRequirement, d2EffectiveResistance,
  d2PhysicalWeaponDamage, d2CombinedCriticalChance, d2CrushingBlowDamage
};
