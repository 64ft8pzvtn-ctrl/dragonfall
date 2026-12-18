'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../reference/reference-engine');

const classes = {
  amazon: {hp:50,mana:15,stamina:84,str:20,dex:20,vit:20,ene:20,lifePerLevel:2,manaPerLevel:1.5,staminaPerLevel:1,lifePerVit:3,manaPerEnergy:1.5,staminaPerVit:1},
  barbarian: {hp:55,mana:10,stamina:92,str:30,dex:20,vit:25,ene:10,lifePerLevel:2,manaPerLevel:1,staminaPerLevel:1,lifePerVit:4,manaPerEnergy:1,staminaPerVit:1}
};

test('Dragonfall resource growth: level, vitality and energy are independent inputs', () => {
  const out = R.dragonfallResources({classData:classes.barbarian,level:10,vit:25,ene:10});
  assert.equal(out.maxHp, 55 + 9*2);
  assert.equal(out.maxMana, 10 + 9*1);
  assert.equal(out.maxStamina, 92 + 9);
});

test('Dragonfall vitality and equipment bonuses affect resource caps as coded', () => {
  const out = R.dragonfallResources({classData:classes.barbarian,level:1,vit:25,ene:10,gearVit:5,gearHp:20,gearStamina:10,maxLifePct:10});
  assert.equal(out.maxHp, Math.round((55 + 5*4 + 20)*1.1));
  assert.equal(out.maxStamina, 92 + 5 + 10);
});

test('Dragonfall damage formula floors after applying percentage', () => {
  assert.equal(R.dragonfallDamage({strength:30,dexterity:20,gearStrength:10,gearDexterity:5,weaponBaseDamage:100,weaponDamagePct:100,weaponFlatDamage:10,offWeaponFlatDamage:20,offWeaponDamagePct:50}), Math.floor((100*2+10+20+30*1.7+10*1.7+25*.35)*1.5));
});

test('Dragonfall armor formula is distinct from D2 hit avoidance', () => {
  assert.equal(R.dragonfallArmor({dexterity:20,gearDexterity:10,gearArmor:100,shoutLevel:2,defianceAura:1}), Math.floor(30*.35+100+40+50));
  assert.ok(R.dragonfallArmorMitigation(150) - R.dragonfallArmorMitigation(0) > 0);
});

test('Dragonfall preserves overcap resistance and caps only after difficulty penalty', () => {
  assert.equal(R.dragonfallDisplayedResist(120),120);
  assert.equal(R.dragonfallEffectiveResist({displayedResist:R.dragonfallDisplayedResist(120),difficultyPenalty:40}),75);
});

test('D2 resistance reference retains overcap before applying penalty', () => {
  assert.equal(R.d2EffectiveResistance({resistance:120,difficultyPenalty:40,maxResistance:75}),75);
  assert.equal(R.d2EffectiveResistance({resistance:120,difficultyPenalty:40,maxResistance:85}),80);
});

test('D2 chance to hit uses AR, defense and relative level with 5-95 caps', () => {
  assert.equal(R.d2ChanceToHit({attackRating:100,defense:100,attackerLevel:50,defenderLevel:50,classId:'amazon'}), 52.38095238095238);
  assert.equal(R.d2ChanceToHit({attackRating:0,defense:100,attackerLevel:50,defenderLevel:50}),5);
  assert.equal(R.d2ChanceToHit({attackRating:100000,defense:1,attackerLevel:99,defenderLevel:1}),95);
});

test('D2 block chance depends on shield, class, dexterity and level', () => {
  assert.equal(R.d2BlockChance({shieldBlock:30,hasShield:true,classId:'paladin',dexterity:100,level:50}), 51);
  assert.equal(R.d2BlockChance({shieldBlock:30,hasShield:true,classId:'paladin',dexterity:200,level:50}), 75);
  assert.equal(R.d2BlockChance({shieldBlock:30,hasShield:true,classId:'paladin',dexterity:100,level:50,running:true}), 17);
});

test('D2 weapon ED and off-weapon ED apply in separate stages', () => {
  const out = R.d2PhysicalWeaponDamage({baseMin:10,baseMax:20,weaponEdPct:100,flatMin:5,flatMax:5,statBonusPct:100,offWeaponEdPct:50});
  assert.equal(out.min,(10*2+5)*2.5);
  assert.equal(out.max,(20*2+5)*2.5);
});

test('D2 Critical Strike and Deadly Strike combine with diminishing overlap', () => {
  assert.equal(R.d2CombinedCriticalChance(50,50),75);
  assert.equal(R.d2CombinedCriticalChance(100,100),100);
});

test('Dragonfall incoming damage returns a transparent stage breakdown', () => {
  const out = R.dragonfallIncomingDamage({raw:100,type:'fire',flatDamageReduction:5,magicDamageReduction:3,effectiveResist:50,auraReductionPct:10,damageReductionPct:20,damageTakenToManaPct:25,absorb:5});
  assert.equal(out.afterFlat,92);
  assert.equal(out.beforeConversion,92*.5*.9*.8);
  assert.equal(out.converted,out.beforeConversion*.25);
  assert.equal(out.absorbed,5);
  assert.ok(out.finalDamage>=0);
});

test('Dragonfall IAS interval follows current cooldown scaling and floor', () => {
  assert.equal(R.dragonfallAttackInterval(.48,0),.48);
  assert.equal(R.dragonfallAttackInterval(.48,100),.24);
  assert.equal(R.dragonfallAttackInterval(.48,300),.24);
});

test('D2 Crushing Blow is based on pre-hit current life and target/attack type', () => {
  assert.equal(R.d2CrushingBlowDamage({currentLife:1000,targetType:'normal',attackType:'melee'}),250);
  assert.equal(R.d2CrushingBlowDamage({currentLife:1000,targetType:'superUniqueBoss',attackType:'melee'}),125);
  assert.equal(R.d2CrushingBlowDamage({currentLife:1000,targetType:'normal',attackType:'ranged'}),125);
  assert.equal(R.d2CrushingBlowDamage({currentLife:1000,targetType:'normal',attackType:'melee',players:8}),250/4.5);
});

test('D2 cannot block without a shield', () => { assert.equal(R.d2BlockChance({hasShield:false,shieldBlock:0,classId:'paladin',dexterity:200,level:99}),0); });

test('D2 requirements reduction applies to the item itself and rounds down', () => { assert.equal(R.d2ReducedRequirement(232,30),162); assert.equal(R.d2ReducedRequirement(189,20),151); });
