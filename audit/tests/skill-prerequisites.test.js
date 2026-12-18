'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'style.css'),'utf8');
function literal(name){
 const re=new RegExp(`const\\s+${name}\\s*=\\s*(\\[[\\s\\S]*?\\]);`);
 const match=game.match(re);assert.ok(match,`missing ${name}`);
 return vm.runInNewContext(`(${match[1]})`);
}
const builderMatch=game.match(/function buildSkillPrerequisites\(skillIds,postreq\)\s*\{[\s\S]*?\n\}/);
assert.ok(builderMatch,'missing runtime prerequisite graph builder');
const buildSkillPrerequisites=vm.runInNewContext(`(${builderMatch[0]})`);
const classes=[
 {name:'Amazon',prefix:'AMAZON',ids:'AMAZON_SKILL_IDS',names:'AMAZON_SKILL_NAMES',levels:'AMAZON_SKILL_LEVELS'},
 {name:'Assassin',prefix:'ASSASSIN',ids:'ASSASSIN_IDS',names:'ASSASSIN_NAMES',levels:'ASSASSIN_LEVELS'},
 {name:'Barbarian',prefix:'BARBARIAN',ids:'BARBARIAN_IDS',names:'BARBARIAN_NAMES',levels:'BARBARIAN_LEVELS'},
 {name:'Necromancer',prefix:'NECROMANCER',ids:'NECROMANCER_IDS',names:'NECROMANCER_NAMES',levels:'NECROMANCER_LEVELS',direct:true},
 {name:'Paladin',prefix:'PALADIN',ids:'PALADIN_IDS',names:'PALADIN_NAMES',levels:'PALADIN_LEVELS'},
 {name:'Druid',prefix:'DRUID',ids:'DRUID_IDS',names:'DRUID_NAMES',levels:'DRUID_LEVELS'},
 {name:'Sorceress',prefix:'SORCERESS',ids:'SORCERESS_IDS',names:'SORCERESS_NAMES',levels:'SORCERESS_LEVELS'},
];
const compiled={};
for(const c of classes){
 const ids=literal(c.ids),names=literal(c.names),levels=ids.map(id=>({1:1,2:6,3:12,4:18,5:24,6:30}[+id.match(/r(\d+)/)[1]]));
 let postreq=[],prereqs;
 if(c.direct){const reqMatch=game.match(/const NECROMANCER_REQUIREMENTS=(\{[\s\S]*?\});/);assert.ok(reqMatch,'missing Necromancer D2R requirement map');const requirements=vm.runInNewContext(`(${reqMatch[1]})`);postreq=[];prereqs=vm.runInNewContext(`(${game.match(/function buildSkillPrerequisitesFromNames\(skillIds,skillNames,requirements\)\s*\{[\s\S]*?\n\}/)[0]})`)(ids,names,requirements);}
 else {postreq=literal(`${c.prefix}_POSTREQ`);prereqs=buildSkillPrerequisites(ids,postreq);}
 compiled[c.name]={ids,names,levels,postreq,prereqs};
 test(`${c.name}: all 30 skills have valid prerequisite graph`,()=>{
  assert.equal(ids.length,30);assert.equal(names.length,30);assert.equal(levels.length,30);if(!c.direct)assert.equal(postreq.length,30);
  const idx=new Map(ids.map((id,i)=>[id,i]));
  const graph=new Map(ids.map((id,i)=>[id,prereqs[i].map(p=>idx.get(p))]));
  for(let i=0;i<30;i++){
   assert.ok(Array.isArray(prereqs[i]));
   for(const prereqId of prereqs[i]){
    assert.ok(idx.has(prereqId),`${names[i]} points to missing prerequisite ${prereqId}`);
    const j=idx.get(prereqId);
    assert.notEqual(i,j,`${names[i]} cannot require itself`);
    assert.equal(Math.floor(i/10),Math.floor(j/10),`${names[i]} has cross-tree prerequisite ${names[j]}`);
    assert.ok(levels[j]<=levels[i],`${names[i]} level ${levels[i]} cannot require later-level ${names[j]} level ${levels[j]}`);
   }
  }
  const visiting=new Set(),visited=new Set();
  function visit(i){if(visiting.has(i))throw new Error(`${c.name} prerequisite cycle at ${names[i]}`);if(visited.has(i))return;visiting.add(i);for(const j of graph.get(ids[i]))visit(j);visiting.delete(i);visited.add(i)}
  for(let i=0;i<30;i++)visit(i);
 });
}
test('Druid: Firestorm is available at level 1 with no prerequisite',()=>{
 const d=compiled.Druid,idx=d.names.indexOf('Firestorm');assert.equal(d.levels[idx],1);assert.deepEqual(Array.from(d.prereqs[idx]),[]);
});
test('Druid: Molten Boulder requires Firestorm, not the reverse',()=>{
 const d=compiled.Druid,fire=d.ids[d.names.indexOf('Firestorm')],molten=d.names.indexOf('Molten Boulder');
 assert.deepEqual(Array.from(d.prereqs[molten]),[fire]);
});
test('Druid: Fissure follows Molten Boulder in the unlock chain',()=>{
 const d=compiled.Druid,molten=d.ids[d.names.indexOf('Molten Boulder')],fissure=d.names.indexOf('Fissure');
 assert.deepEqual(Array.from(d.prereqs[fissure]),[molten]);
});

test('Necromancer: Raise Skeleton is level 1; Skeleton Mastery requires Raise Skeleton',()=>{
 const n=compiled.Necromancer,raise=n.names.indexOf('Raise Skeleton'),mastery=n.names.indexOf('Skeleton Mastery');
 assert.deepEqual(Array.from(n.prereqs[raise]),[]);
 assert.deepEqual(Array.from(n.prereqs[mastery]),[n.ids[raise]]);
});
test('Necromancer: Revive requires both Raise Skeletal Mage and Iron Golem',()=>{
 const n=compiled.Necromancer,revive=n.names.indexOf('Revive');
 assert.deepEqual(new Set(Array.from(n.prereqs[revive])),new Set([n.ids[n.names.indexOf('Raise Skeletal Mage')],n.ids[n.names.indexOf('Iron Golem')]]));
});
test('Necromancer: Poison Explosion requires Poison Dagger and Corpse Explosion',()=>{
 const n=compiled.Necromancer,skill=n.names.indexOf('Poison Explosion');
 assert.deepEqual(new Set(Array.from(n.prereqs[skill])),new Set([n.ids[n.names.indexOf('Poison Dagger')],n.ids[n.names.indexOf('Corpse Explosion')]]));
});
test('Necromancer: Lower Resist requires Life Tap and Decrepify',()=>{
 const n=compiled.Necromancer,skill=n.names.indexOf('Lower Resist');
 assert.deepEqual(new Set(Array.from(n.prereqs[skill])),new Set([n.ids[n.names.indexOf('Life Tap')],n.ids[n.names.indexOf('Decrepify')]]));
});
test('Amazon, Sorceress and Paladin prerequisite direction uses a known D2 chain',()=>{
 const a=compiled.Amazon,s=compiled.Sorceress,p=compiled.Paladin;
 assert.deepEqual(Array.from(a.prereqs[a.names.indexOf('Power Strike')]),[a.ids[a.names.indexOf('Jab')]]);
 assert.deepEqual(Array.from(s.prereqs[s.names.indexOf('Fire Ball')]),[s.ids[s.names.indexOf('Fire Bolt')]]);
 assert.deepEqual(Array.from(p.prereqs[p.names.indexOf('Holy Fire')]),[p.ids[p.names.indexOf('Might')]]);
});

test('Assassin and Barbarian prerequisite direction is correct',()=>{
 const a=compiled.Assassin,b=compiled.Barbarian;
 assert.deepEqual(Array.from(a.prereqs[a.names.indexOf('Wake of Fire')]),[a.ids[a.names.indexOf('Fire Blast')]]);
 assert.deepEqual(Array.from(b.prereqs[b.names.indexOf('Double Swing')]),[b.ids[b.names.indexOf('Bash')]]);
});
test('all seven runtime skill catalogs consume corrected prerequisite arrays',()=>{
 for(const c of classes)assert.ok(game.includes(`prereq:${c.prefix}_PREREQUISITES[i]`),`${c.name} runtime catalog not wired`);
 assert.doesNotMatch(game,/prereq:[A-Z_]+_POSTREQ\[i\]/);
 assert.ok(game.includes('buildSkillPrerequisitesFromNames(NECROMANCER_IDS,NECROMANCER_NAMES,NECROMANCER_REQUIREMENTS)'));
});
test('new character starts in Rogue Encampment and legacy save area is not forcibly overwritten',()=>{
 assert.match(game,/enterArea\('a1-01',false\);save\(false\);notify\(`你选择了\$\{c\.name\}，抵达罗格营地！`\)/);
 assert.doesNotMatch(game,/if\(currentAreaId==='a1-01'&&player\.level===1\)currentAreaId='a1-02'/);
});
test('all eight skill keys are in one 4x2 grid; attack shares bottom quickslot row',()=>{
 const actions=html.match(/<div class="actions">([\s\S]*?)<\/div>/)?.[1]||'';
 const quick=html.match(/<div id="quickslots">([\s\S]*?)<\/div>/)?.[1]||'';
 assert.equal((actions.match(/data-skill=/g)||[]).length,8);
 assert.match(quick,/id="attack"/);
 assert.doesNotMatch(actions,/id="attack"/);
 assert.match(css,/#quickslots #attack\{[^}]*width:64px/);
 assert.match(css,/grid-template-columns:repeat\(4,55px\)/);
 assert.match(css,/grid-template-rows:repeat\(2,55px\)/);
});
test('all nine menu controls are compactly arranged in two rows (4+5) to the right of the minimap',()=>{
 const menu=html.match(/<div id="menu">([\s\S]*?)<\/div>/)?.[1]||'';
 assert.equal((menu.match(/<button/g)||[]).length,9);
 assert.match(css,/#menu\{z-index:24;top:max\(8px,env\(safe-area-inset-top\)\);left:auto;right:10px;width:min\(540px/);
 assert.match(css,/grid-template-columns:repeat\(20,minmax\(0,1fr\)\)/);
 assert.match(css,/#menu button\{grid-column:span 5/);
 assert.match(css,/#menu button:nth-child\(n\+5\)\{grid-column:span 4\}/);
});
