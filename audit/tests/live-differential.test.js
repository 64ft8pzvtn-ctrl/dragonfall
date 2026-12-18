'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGameSnapshot } = require('../adapter/load-game-snapshot');
const R = require('../reference/reference-engine');

function fresh() { return loadGameSnapshot({random:()=>0.5}); }

test('live recalcStats matches independent Dragonfall resource/damage/armor formulas for a clean Barbarian', () => {
  const g = fresh();
  const p = g.player;
  p.classId = 'barbarian'; p.level = 12;
  p.str = 40; p.dex = 35; p.vit = 30; p.ene = 10;
  p.baseStats = {str:30,dex:20,vit:25,ene:10};
  p.resourceBase = {hp:55,mana:10,stamina:92,level:1,vit:25,ene:10};
  g.equipment.weapon = {id:'audit-weapon',slot:'weapon',weaponDamage:[10,20],stats:{damage:5,damagePct:20,str:3,dex:2,armor:7,hp:9,mana:4,stamina:6}};
  g.recalcStats();
  const p2 = g.player;
  const expectedResources = R.dragonfallResources({classData:g.classes.barbarian,level:12,resourceBase:p.resourceBase,vit:30,ene:10,gearVit:0,gearEne:0,gearHp:9,gearMana:4,gearStamina:6});
  assert.equal(p2.maxHp,expectedResources.maxHp);
  assert.equal(p2.maxMana,expectedResources.maxMana);
  assert.equal(p2.maxStamina,expectedResources.maxStamina);
  assert.equal(p2.damage,R.dragonfallDamage({strength:40,dexterity:35,gearStrength:3,gearDexterity:2,weaponBaseDamage:15,weaponDamagePct:20,weaponFlatDamage:5,offWeaponDamagePct:0}));
  assert.equal(p2.armor,R.dragonfallArmor({dexterity:35,gearDexterity:2,gearArmor:7}));
});

test('live recalcStats keeps paladinSkills restricted to Paladin (regression fix)', () => {
  const g = fresh();
  g.player.classId = 'amazon';
  g.equipment.ring = {id:'audit-paladin-skill-ring',slot:'ring',stats:{paladinSkills:3}};
  g.recalcStats();
  const actual = g.player.allSkills;
  const expected = R.dragonfallEffectiveAllSkills({classId:'amazon',allSkills:0,classSkillBonuses:{paladinSkills:3}});
  assert.equal(actual,0);
  assert.equal(expected,0);
});

test('live recalcStats preserves raw overcap resistance before difficulty penalty (regression fix)', () => {
  const g = fresh();
  g.setDifficultyTier(1);
  g.equipment.ring = {id:'audit-resist-ring',slot:'ring',stats:{fireResist:120}};
  g.recalcStats();
  const actual = g.effectiveResist('fire');
  const expectedD2 = R.d2EffectiveResistance({resistance:120,difficultyPenalty:40,maxResistance:75});
  assert.equal(g.player.fireResist,120);
  assert.equal(actual,75);
  assert.equal(expectedD2,75);
});

test('live playerHit adds Critical Strike and Deadly Strike instead of D2 overlap formula', () => {
  const g = loadGameSnapshot({random:()=>0.8});
  g.player.classId = 'necromancer';
  g.player.critChance = 50;
  g.player.deadlyStrike = 50;
  g.player.damage = 100;
  g.player.dex = 25;
  // Keep the test focused on critical-strike stacking: level advantage makes the hit roll deterministic at the 95% cap.
  g.player.level = 99;
  const enemy = {hp:10000,defense:0,level:1,faction:'野兽',resist:{},alive:true};
  const result = g.playerHit(enemy,100,'physical');
  // The adapter fixes Math.random at 0.8: hit succeeds at the 95% cap; critical chance remains 100%.
  assert.equal(result.critical,true);
  assert.equal(result.dmg,180);
  assert.equal(R.d2CombinedCriticalChance(50,50),75);
});

test('live Crushing Blow is calculated after normal damage, not from pre-hit life', () => {
  const g = fresh();
  g.player.classId = 'necromancer';
  g.player.critChance = 0; g.player.deadlyStrike = 0;
  g.player.crushingBlow = 100; g.player.damage = 100;
  const enemy = {hp:1000,defense:0,faction:'野兽',resist:{},alive:true,boss:false};
  const result = g.playerHit(enemy,100,'physical');
  assert.equal(result.dmg,325);
  assert.equal(enemy.hp,675);
  assert.equal(R.d2CrushingBlowDamage({currentLife:1000,targetType:'normal',attackType:'melee'}),250);
});

test('live Hell resistance penalty is 65, while documented D2 Hell penalty is 100', () => {
  const g = fresh();
  g.setDifficultyTier(2);
  g.equipment.ring = {id:'audit-hell-resist-ring',slot:'ring',stats:{fireResist:75}};
  g.recalcStats();
  const actual = g.effectiveResist('fire');
  const expectedD2 = R.d2EffectiveResistance({resistance:75,difficultyPenalty:100,maxResistance:75});
  assert.equal(actual,10);
  assert.equal(expectedD2,-25);
  assert.notEqual(actual,expectedD2);
});

test('class skill bonuses stay isolated for all seven classes except the known Paladin leak', () => {
  const rows = [
    ['amazon','amazonSkills'],['assassin','assassinSkills'],['barbarian','barbarianSkills'],
    ['necromancer','necromancerSkills'],['druid','druidSkills'],['sorceress','sorceressSkills'],['paladin','paladinSkills']
  ];
  for (const [classId,stat] of rows) {
    const g = fresh(); g.player.classId = classId;
    g.equipment.ring = {id:'audit-class-ring',slot:'ring',stats:{[stat]:2}};
    g.recalcStats();
    const actual = g.player.allSkills;
    const expected = classId === 'sorceress' || classId === 'necromancer' ? 0 : 2;
    // Sorceress/Necromancer skill bonuses are stored in dedicated fields, not allSkills.
    if (classId === 'sorceress') assert.equal(g.player.sorceressSkills,2);
    else if (classId === 'necromancer') assert.equal(g.player.necromancerSkills,2);
    else assert.equal(actual,expected,`${classId} should receive only its own class skill bonus`);
  }
});

test('equipment replacement and removal clear derived stats instead of leaving residue', () => {
  const g = fresh();
  g.player.classId = 'amazon';
  g.equipment.ring = {id:'audit-ring-a',slot:'ring',stats:{str:12,fireResist:35,allSkills:1,attackSpeed:20}};
  g.recalcStats();
  assert.equal(g.player.allSkills,1);
  assert.equal(g.player.attackSpeed,23);
  g.equipment.ring = {id:'audit-ring-b',slot:'ring',stats:{dex:8,coldResist:22}};
  g.recalcStats();
  assert.equal(g.player.allSkills,0);
  assert.equal(g.player.attackSpeed,3);
  assert.equal(g.player.fireResist,0);
  assert.equal(g.player.coldResist,22);
  g.equipment.ring = null;
  g.recalcStats();
  assert.equal(g.player.coldResist,0);
  assert.equal(g.player.dex,20);
});

test('500 randomized equipment snapshots keep core derived stats finite', () => {
  const g = fresh();
  const slots = Object.keys(g.equipment);
  const keys = ['str','dex','vit','ene','damage','armor','hp','mana','attackSpeed','damagePct','castSpeed','attackRating','allResist','fireResist','coldResist','lightningResist','poisonResist','allSkills','fasterHitRecovery','fasterBlockRate','blockChance','deadlyStrike','crushingBlow','maxFireResist','damageReduction'];
  let seed = 0x12345678;
  const rand = () => { seed = (1664525*seed + 1013904223) >>> 0; return seed / 0x100000000; };
  for (let n=0;n<500;n++) {
    for (const slot of slots) {
      if (rand()<0.42) { g.equipment[slot]=null; continue; }
      const stats={};
      for (const k of keys) if (rand()<0.09) stats[k]=Math.round((rand()*2-0.2)*100);
      g.equipment[slot]={id:`stress-${n}-${slot}`,slot,stats,baseDefense:Math.round(rand()*500),weaponDamage:slot==='weapon'||slot==='weapon2'?[Math.round(rand()*100),Math.round(rand()*150)]:null};
    }
    g.recalcStats();
    for (const k of ['damage','armor','maxHp','maxMana','maxStamina','hpRegen','manaRegen','attackSpeed','castSpeed','critChance','fireResist','coldResist','lightningResist','poisonResist']) {
      assert.ok(Number.isFinite(g.player[k]),`seed ${seed} iteration ${n}: ${k} not finite`);
    }
  }
});


test('malformed negative equipment stats are clamped to valid resource boundaries (regression fix)', () => {
  const g = fresh();
  g.equipment.armor = {id:'audit-invalid-armor',slot:'armor',stats:{vit:-1000,hp:-1000,maxLifePct:-50}};
  g.recalcStats();
  assert.ok(g.player.maxHp >= 1);
  assert.ok(g.player.maxMana >= 0);
  assert.ok(g.player.maxStamina >= 0);
});

test('a direct blockChance value is used as a flat block probability without D2 shield/dex/level calculation', () => {
  const g = fresh();
  g.player.blockChance = 100;
  const actualIncoming = g.incomingDamage(100,'physical');
  const d2NoShield = R.d2BlockChance({hasShield:false,classId:'barbarian',shieldBlock:0,dexterity:200,level:99});
  assert.equal(actualIncoming,0);
  assert.equal(d2NoShield,0);
});

test('requirementsPct now reduces the owning item Strength/Dexterity requirements', () => {
  const g = fresh();
  const item = {requiredStrength:100,requiredDexterity:80,stats:{requirementsPct:-50}};
  assert.equal(R.d2ReducedRequirement(item.requiredStrength,50),50);
  assert.equal(R.d2ReducedRequirement(item.requiredDexterity,50),40);
  g.player.str=50; g.player.dex=40; g.player.level=99;
  g.inventory.push({id:'audit-requirement-armor',slot:'armor',requiredStrength:100,requiredDexterity:80,requiredLevel:1,stats:{requirementsPct:-50}});
  g.equipItem(g.inventory.length-1);
  assert.equal(g.equipment.armor?.id,'audit-requirement-armor');
});

test('equipped Strength bonuses can satisfy another slot requirement, but the replaced slot is excluded', () => {
  const g = fresh();
  g.player.str=80; g.player.level=99;
  g.equipment.ring={id:'audit-str-ring',slot:'ring',stats:{str:25}};
  g.inventory.push({id:'audit-heavy-armor',slot:'armor',requiredStrength:100,requiredLevel:1,stats:{}});
  g.equipItem(g.inventory.length-1);
  assert.equal(g.equipment.armor?.id,'audit-heavy-armor');
  const g2 = fresh();
  g2.player.str=80; g2.player.level=99;
  g2.equipment.armor={id:'old-armor',slot:'armor',stats:{str:25}};
  g2.inventory.push({id:'new-heavy-armor',slot:'armor',requiredStrength:100,requiredLevel:1,stats:{}});
  g2.equipItem(g2.inventory.length-1);
  assert.equal(g2.equipment.armor.id,'old-armor');
});

test('live Critical Strike also multiplies pure elemental hit damage', () => {
  const g = fresh();
  g.player.classId='necromancer'; g.player.critChance=100; g.player.deadlyStrike=0; g.player.fireDamage=50;
  const enemy={hp:10000,defense:0,faction:'野兽',resist:{fire:0},alive:true};
  const result=g.playerHit(enemy,100,'fire');
  assert.equal(result.critical,true);
  assert.equal(result.dmg,270);
  // D2 critical/deadly strike only doubles eligible physical damage, not standalone elemental damage.
  assert.equal(100+50,150);
});

test('active set bonuses can satisfy another item Strength requirement', () => {
  const g = fresh();
  g.player.str=75; g.player.level=99;
  const setName='Arctic Gear';
  const set=g.GREEN_SET_CATALOG[setName];
  for (const itemDef of set.items.slice(0,2)) {
    g.equipment[itemDef.slot]={id:`audit-${itemDef.name}`,slot:itemDef.slot,setName,setPartial:itemDef.partial||{},stats:itemDef.stats||{},requiredLevel:1};
  }
  g.recalcStats();
  assert.equal(g.player.str,75);
  g.inventory.push({id:'audit-set-strength-armor',slot:'helm',requiredStrength:80,requiredLevel:1,stats:{}});
  g.equipItem(g.inventory.length-1);
  assert.equal(g.equipment.helm?.id,'audit-set-strength-armor');
});

test('all profession and skill-tree bonuses contribute to the correct skill tree only', () => {
  const cases = [
    ['amazon','amazonSkills','amazonPassiveMagicSkills',1,'AMAZON_SKILLS'],
    ['amazon','amazonSkills','amazonBowSkills',2,'AMAZON_SKILLS'],
    ['assassin','assassinSkills','assassinShadowDisciplines',1,'ASSASSIN_SKILLS'],
    ['barbarian','barbarianSkills','barbarianWarcries',1,'BARBARIAN_SKILLS'],
    ['barbarian','barbarianSkills','barbarianCombatSkills',2,'BARBARIAN_SKILLS'],
    ['necromancer','necromancerSkills','necromancerSummoningSkills',0,'NECROMANCER_SKILLS'],
    ['necromancer','necromancerSkills','necromancerPoisonBoneSkills',1,'NECROMANCER_SKILLS'],
    ['necromancer','necromancerSkills','necromancerCurses',2,'NECROMANCER_SKILLS'],
    ['druid','druidSkills','druidElementalSkills',0,'DRUID_SKILLS'],
    ['druid','druidSkills','druidShapeShiftingSkills',1,'DRUID_SKILLS'],
    ['paladin','paladinSkills','paladinDefensiveAuraSkills',0,'PALADIN_SKILLS'],
    ['paladin','paladinSkills','paladinCombatSkills',2,'PALADIN_SKILLS'],
    ['sorceress','sorceressSkills','fireSkills',2,'SORCERESS_SKILLS']
  ];
  for(const [classId,classStat,treeStat,tree,listName] of cases){
    const g=fresh();g.player.classId=classId;
    g.equipment.ring={id:`audit-${treeStat}`,slot:'ring',stats:{[classStat]:1,[treeStat]:2}};
    g.recalcStats();
    const skill=g[listName].find(x=>x.tree===tree);
    const ranks=g.getSnapshot()[`${classId}SkillRanks`]||{};
    const actual=g.effectiveSkillRank(classId,skill.id,g[listName],id=>ranks[id]||0);
    assert.equal(actual,3,`${classId}/${treeStat} should add +1 class skill and +2 tree skill`);
  }
});

test('Amazon, Assassin and Barbarian passive ranks include applicable soft skill bonuses', () => {
  const g=fresh();
  g.player.classId='amazon';
  const amazonSkill=g.AMAZON_SKILLS.find(x=>x.name==='Critical Strike');
  g.amazonSkillRanks[amazonSkill.id]=5;
  g.equipment.ring={id:'audit-amazon-passive',slot:'ring',stats:{amazonSkills:2,amazonPassiveMagicSkills:3}};
  g.recalcStats();
  assert.equal(g.amazonPassiveRank('Critical Strike'),10);
  const a=fresh();a.player.classId='assassin';
  const assassinSkill=a.ASSASSIN_SKILLS.find(x=>x.name==='Claw Mastery');
  a.assassinSkillRanks[assassinSkill.id]=5;
  a.equipment.ring={id:'audit-assassin-passive',slot:'ring',stats:{assassinSkills:2,assassinShadowDisciplines:3}};
  a.recalcStats();
  assert.equal(a.assassinPassiveRank('Claw Mastery'),10);
  const b=fresh();b.player.classId='barbarian';
  const barbSkill=b.BARBARIAN_SKILLS.find(x=>x.name==='Sword Mastery');
  b.barbarianSkillRanks[barbSkill.id]=5;
  b.equipment.ring={id:'audit-barb-passive',slot:'ring',stats:{barbarianSkills:2}};
  b.recalcStats();
  assert.equal(b.barbarianPassiveRank('Sword Mastery'),7);
});

test('Sorceress passive mastery rank refreshes when skill-boosting gear changes', () => {
  const g=fresh();g.player.classId='sorceress';
  const mastery=g.SORCERESS_SKILLS.find(x=>x.name==='Fire Mastery');
  g.sorceressSkillRanks[mastery.id]=5;
  g.sorceressSkillBar[0]=mastery.id;
  g.castSorceressSkill(0);
  assert.equal(g.player.sorceressPassiveRanks['Fire Mastery'],5);
  g.equipment.ring={id:'audit-fire-mastery-ring',slot:'ring',stats:{sorceressSkills:2,fireSkills:3}};
  g.recalcStats();
  assert.equal(g.player.sorceressPassiveRanks['Fire Mastery'],10);
});

test('Barbarian class skill bonus is counted once, not twice, in Battle Orders rank', () => {
  const g=fresh();g.player.classId='barbarian';g.player.mana=1000;
  const sk=g.BARBARIAN_SKILLS.find(x=>x.name==='Battle Orders');
  g.barbarianSkillRanks[sk.id]=1;g.barbarianSkillBar[0]=sk.id;
  g.equipment.ring={id:'audit-barb-allskills',slot:'ring',stats:{barbarianSkills:2}};
  g.recalcStats();g.castBarbarianSkill(0);
  assert.equal(g.player.battleOrdersBonus,.41);
});

test('skill synergy engine reads hard-point ranks from all seven profession trees', () => {
  const g=fresh();
  const cases=[
    ['amazon','AMAZON_SKILLS','amazonSkillRanks','Power Strike',['Lightning Bolt','Charged Strike','Lightning Strike','Lightning Fury'],[1,1,1,1],'lightning',40],
    ['assassin','ASSASSIN_SKILLS','assassinSkillRanks','Phoenix Strike',['Fists of Fire','Claws of Thunder','Blades of Ice'],[1,1,1],'mixed',39],
    ['barbarian','BARBARIAN_SKILLS','barbarianSkillRanks','Bash',['Stun'],[1],'physical',5],
    ['necromancer','NECROMANCER_SKILLS','necromancerSkillRanks','Bone Spear',['Teeth','Bone Wall','Bone Prison'],[1,2,3],'mixed',42],
    ['paladin','PALADIN_SKILLS','paladinSkillRanks','Blessed Hammer',['Blessed Aim','Vigor'],[1,2],'mixed',42],
    ['druid','DRUID_SKILLS','druidSkillRanks','Firestorm',['Molten Boulder','Fissure'],[1,2],'mixed',69],
    ['sorceress','SORCERESS_SKILLS','sorceressSkillRanks','Fire Ball',['Fire Bolt','Meteor'],[2,3],'fire',70]
  ];
  for(const [classId,listName,rankName,target,sources,sourceRanks,element,expected] of cases){
    const list=g[listName];
    for(let i=0;i<sources.length;i++){
      const source=list.find(x=>x.name===sources[i]);
      assert.ok(source,`${classId} missing synergy source ${sources[i]}`);
      g[rankName][source.id]=sourceRanks[i];
    }
    const value=g.classSkillSynergyBonus(classId,target,element);
    assert.equal(value,expected,`${classId}/${target} synergy`);
    // +skills must not increase synergy ranks: D2 synergies use hard points.
    g.player.classId=classId;g.equipment.ring={id:'audit-synergy-soft',slot:'ring',stats:{allSkills:20}};g.recalcStats();
    assert.equal(g.classSkillSynergyBonus(classId,target,element),expected);
    g.equipment.ring=null;g.recalcStats();
  }
});

test('Elemental and compound damage-per-level synergy clauses are parsed without losing their source skill', () => {
  const g=fresh();
  for(const name of ['Resist Fire','Resist Cold','Resist Lightning','Salvation']){
    const sk=g.PALADIN_SKILLS.find(x=>x.name===name);g.paladinSkillRanks[sk.id]=1;
  }
  assert.equal(g.classSkillSynergyBonus('paladin','Vengeance','mixed'),32);
  const s=fresh();
  for(const name of ['Frozen Armor','Chilling Armor']){
    const sk=s.SORCERESS_SKILLS.find(x=>x.name===name);s.sorceressSkillRanks[sk.id]=1;
  }
  assert.equal(s.classSkillSynergyBonus('sorceress','Shiver Armor','cold'),18);
});

test('Fist of the Heavens separates Holy Bolt and Lightning synergy damage components', () => {
  const g=fresh();g.player.classId='paladin';g.player.mana=1e6;g.player.damage=100;g.player.x=0;g.player.y=0;
  const fist=g.PALADIN_SKILLS.find(x=>x.name==='Fist of the Heavens');
  const holyBolt=g.PALADIN_SKILLS.find(x=>x.name==='Holy Bolt');
  const holyShock=g.PALADIN_SKILLS.find(x=>x.name==='Holy Shock');
  g.paladinSkillRanks[fist.id]=1;g.paladinSkillRanks[holyBolt.id]=2;g.paladinSkillRanks[holyShock.id]=3;
  g.setSkillBar('paladin',0,fist.id);g.setEnemies([{x:100,y:0,hp:1e6,defense:0,faction:'野兽',resist:{},alive:true,status:{}}]);
  g.clearHitLog();g.castPaladinSkill(0);
  assert.ok(Math.abs(g.getHitLog()[0].base-245.025)<1e-9);
  assert.ok(Math.abs(g.skillProjectiles[0].damage-149.175)<1e-9);
});

test('weapon ED and off-weapon ED are applied in separate stages', () => {
  const g=fresh();g.player.str=0;g.player.dex=0;
  g.equipment.weapon={id:'audit-ed-weapon',slot:'weapon',weaponDamage:[100,100],stats:{damagePct:100,damage:10}};
  g.equipment.armor={id:'audit-offweapon-ed',slot:'armor',stats:{damagePct:50,damage:20}};
  g.recalcStats();
  const expected=R.d2PhysicalWeaponDamage({baseMin:100,baseMax:100,weaponEdPct:100,flatMin:30,flatMax:30,offWeaponEdPct:50});
  assert.equal(g.player.weaponDamagePct,100);
  assert.equal(g.player.offWeaponDamagePct,50);
  assert.equal(g.player.damage,Math.floor(expected.min));
  assert.equal(g.player.damage,345);
});

test('weapon socket/runeword ED is weapon ED while armor runeword ED is off-weapon ED', () => {
  const g=fresh();g.player.str=0;g.player.dex=0;
  g.equipment.weapon={id:'audit-grief',slot:'weapon',weaponDamage:[100,100],sockets:4,stats:{},socketed:[4,2,27,22].map(runeId=>({specialKind:'rune',runeId}))};
  g.recalcStats();
  assert.equal(g.player.weaponDamagePct,350);
  assert.equal(g.player.offWeaponDamagePct,0);
  assert.equal(g.player.damage,450);
  const a=fresh();a.player.str=0;a.player.dex=0;
  a.equipment.weapon={id:'audit-plain-weapon',slot:'weapon',weaponDamage:[100,100],stats:{}};
  a.equipment.armor={id:'audit-fortitude-armor',slot:'armor',sockets:4,stats:{},socketed:[0,11,13,27].map(runeId=>({specialKind:'rune',runeId}))};
  a.recalcStats();
  assert.equal(a.player.weaponDamagePct,0);
  assert.equal(a.player.offWeaponDamagePct,200);
  assert.equal(a.player.damage,300);
});

test('Aldur full-set 350% ED is off-weapon and Aldur Rhythm 200% is damage-to-demons', () => {
  const g=fresh();g.player.classId='druid';g.player.str=0;g.player.dex=0;
  const setName="Aldur's Watchtower";const set=g.GREEN_SET_CATALOG[setName];
  for(const def of set.items){
    g.equipment[def.slot]={id:`audit-${def.name}`,slot:def.slot,setName,setPartial:def.partial||{},setFull:set.full,stats:def.stats||{},weaponDamage:def.weaponDamage||null,baseDefense:def.def?.[0]||0,requiredLevel:1};
  }
  g.recalcStats();
  assert.equal(g.player.weaponDamagePct,0);
  assert.equal(g.player.offWeaponDamagePct,350);
  assert.equal(g.player.damageToDemons,200);
  assert.equal(g.player.damageToUndead,50);
});

test('resource and armor boundaries clamp invalid negative gear while preserving zero current resources', () => {
  const g=fresh();g.player.hp=0;g.player.mana=0;g.player.stamina=0;
  g.equipment.armor={id:'audit-negative-resources',slot:'armor',stats:{hp:-100000,mana:-100000,stamina:-100000,armor:-100000}};
  g.recalcStats();
  assert.equal(g.player.maxHp,1);
  assert.equal(g.player.maxMana,0);
  assert.equal(g.player.maxStamina,0);
  assert.equal(g.player.armor,0);
  assert.equal(g.player.hp,0);
  assert.equal(g.player.mana,0);
  assert.equal(g.player.stamina,0);
});

test('gear aggregation does not double-count duplicated stat keys', () => {
  const g=fresh();g.player.classId='amazon';g.player.ene=0;
  g.equipment.armor={id:'audit-duplicate-keys',slot:'armor',stats:{damageToDemons:11,damageToUndead:12,fireDamage:13,lightningDamage:14,manaRegenPct:10,cannotBeFrozen:1}};
  g.recalcStats();
  assert.equal(g.player.damageToDemons,11);
  assert.equal(g.player.damageToUndead,12);
  assert.equal(g.player.fireDamage,13);
  assert.equal(g.player.lightningDamage,14);
  assert.equal(g.player.cannotBeFrozen,1);
  assert.ok(Math.abs(g.player.manaRegen-.715)<1e-9);
});

test('static scanner detects no duplicate equipment aggregation keys', () => {
  const registry=require('../reports/field-registry.json');
  assert.deepEqual(registry.duplicateAggregationKeys,[]);
});

test('live spell-style elemental hits bypass physical attack-rating checks', () => {
  const g = loadGameSnapshot({random:()=>0.9});
  g.player.level = 1;
  g.player.dex = 0;
  g.player.attackRating = 0;
  g.player.critChance = 0;
  g.player.deadlyStrike = 0;
  const enemy = {hp:10000,defense:999999,level:85,faction:'恶魔',resist:{fire:0},alive:true};
  const result = g.playerHit(enemy,100,'fire');
  assert.notEqual(result.miss,true);
  assert.ok(result.dmg > 0);
});
