#!/usr/bin/env node
'use strict';
// Probes each of the 210 currently defined skills against the real game execution path.
// This is a coverage inventory, not a claim that displayed text is numerically correct.
const fs=require('node:fs');
const path=require('node:path');
const {loadGameSnapshot}=require('./adapter/load-game-snapshot');
const config=[
  {classId:'amazon',list:'AMAZON_SKILLS',ranks:'amazonSkillRanks',cast:'castTreeSkill',stat:'setSkillStats'},
  {classId:'assassin',list:'ASSASSIN_SKILLS',ranks:'assassinSkillRanks',cast:'castTreeSkill',stat:'assassinStatWithSynergy'},
  {classId:'barbarian',list:'BARBARIAN_SKILLS',ranks:'barbarianSkillRanks',cast:'castBarbarianSkill',stat:'barbarianStat'},
  {classId:'necromancer',list:'NECROMANCER_SKILLS',ranks:'necromancerSkillRanks',cast:'castNecromancerSkill',stat:'necromancerStat'},
  {classId:'paladin',list:'PALADIN_SKILLS',ranks:'paladinSkillRanks',cast:'castPaladinSkill',stat:'paladinStat'},
  {classId:'druid',list:'DRUID_SKILLS',ranks:'druidSkillRanks',cast:'castDruidSkill',stat:'druidStat'},
  {classId:'sorceress',list:'SORCERESS_SKILLS',ranks:'sorceressSkillRanks',cast:'castSorceressSkill',stat:'sorceressStat'}
];
const rows=[];
const baseDamage=Number(process.env.DF_AUDIT_BASE_DAMAGE??100);
const outputName=process.env.DF_AUDIT_OUTPUT||'skill-cast-probe.json';
for(const c of config){
  const base=loadGameSnapshot({random:()=>0.1});
  const skills=base[c.list];
  for(const skill of skills){
    const g=loadGameSnapshot({random:()=>0.1});
    g.player.classId=c.classId;g.player.level=99;g.player.mana=1000000;g.player.damage=baseDamage;g.player.x=0;g.player.y=0;
    g[c.ranks][skill.id]=1;g.setSkillBar(c.classId,0,skill.id);
    const enemy={id:'probe-target',name:'Probe Target',type:'beast',faction:'野兽',x:100,y:0,hp:1000000,maxHp:1000000,defense:0,alive:true,resist:{fire:0,cold:0,lightning:0,poison:0},status:{}};
    g.setEnemies([enemy]);g.clearHitLog();
    let castResult=null,error=null;
    try{castResult=g[c.cast](0)}catch(e){error=String(e&&e.stack||e)}
    let statText='';
    try{statText=g[c.stat](skill.name,1)}catch(e){statText='[STAT_ERROR] '+String(e.message||e)}
    const snap=g.getSnapshot();
    const projectiles=(g.skillProjectiles||[]).map(p=>({damage:p.damage,element:p.element,skill:p.skill,life:p.life,pierce:p.pierce}));
    const hitLog=g.getHitLog();
    const minions=[...(g.player.necroMinions||[]),...(g.player.druidMinions||[])].map(m=>({name:m.name,kind:m.kind,hp:m.hp,damage:m.damage,element:m.element,life:m.life}));
    rows.push({classId:c.classId,id:skill.id,name:skill.name,tree:skill.tree,requiredLevel:skill.level,rank:1,description:skill.desc,synergy:skill.synergy,special:skill.special||null,statText,castResult,error,hitLog,projectiles,minions,effects:{armorBuff:g.player.armorBuff||0,armorBuffTimer:g.player.armorBuffTimer||0,attackSpeed:g.player.attackSpeed||0,castSpeed:g.player.castSpeed||0,moveBuff:g.player.moveBuff||0,allSkills:g.player.allSkills||0,skillTreeBonus:g.player.skillTreeBonuses?.[c.classId]?.[skill.tree]||0,sorceressPassiveRanks:g.player.sorceressPassiveRanks||null,paladinAura:g.player.paladinAura||null},enemyHpAfter:enemy.hp,enemyStatus:enemy.status});
  }
}
const report={projectVersion:'2.19',baseDamage,generatedAt:new Date().toISOString(),skillCount:rows.length,classes:Object.fromEntries(config.map(c=>[c.classId,rows.filter(r=>r.classId===c.classId).length])),castErrors:rows.filter(r=>r.error).map(r=>({classId:r.classId,id:r.id,name:r.name,error:r.error})),noObservableEffect:rows.filter(r=>!r.error&&!r.hitLog.length&&!r.projectiles.length&&!r.minions.length&&!r.effects.armorBuff&&!r.effects.moveBuff&&!r.effects.paladinAura&&!r.effects.sorceressPassiveRanks&&!r.enemyStatus),skills:rows};
const out=path.join(__dirname,'reports',outputName);fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify({skillCount:report.skillCount,classes:report.classes,castErrors:report.castErrors.length,noObservableEffect:report.noObservableEffect.length,output:out},null,2));
