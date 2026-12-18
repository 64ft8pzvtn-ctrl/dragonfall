'use strict';
// Test-only adapter: evaluates the existing game runtime in a minimal VM DOM shim,
// then exposes a narrow snapshot API. Reference formulas never import this module.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function makeElement(id = '') {
  const el = {
    id, style: {}, dataset: {}, classList: (()=>{const names=new Set();return {add(...v){v.forEach(x=>names.add(x));},remove(...v){v.forEach(x=>names.delete(x));},toggle(v){if(names.has(v)){names.delete(v);return false;}names.add(v);return true;},contains(v){return names.has(v);}}})(),
    children: [], value: '', checked: false, textContent: '', innerHTML: '', _queryCache:new Map(),
    addEventListener(){}, removeEventListener(){}, appendChild(x){this.children.push(x);return x;},
    remove(){}, setAttribute(){}, getAttribute(){return null;}, closest(){return null;},
    querySelector(sel){if(!this._queryCache.has(sel))this._queryCache.set(sel,makeElement(`${this.id}:${sel}`));return this._queryCache.get(sel);}, querySelectorAll(){return [];},
    getBoundingClientRect(){return {left:0,top:0,width:100,height:100};},
    setPointerCapture(){}, focus(){}, click(){},
    getContext(){return ctx;}
  };
  const ctx = new Proxy({
    canvas: el,
    measureText(){return {width:10};},
    createLinearGradient(){return {addColorStop(){}};},
    createRadialGradient(){return {addColorStop(){}};},
    createPattern(){return {};},
    getImageData(){return {data:new Uint8ClampedArray(4)};},
    isPointInPath(){return false;}
  }, {get(target, key){if(key in target)return target[key];return ()=>{};},set(target,key,value){target[key]=value;return true;}});
  return el;
}

function loadGameSnapshot(options = {}) {
  const root = path.resolve(__dirname, '../..');
  let source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  const marker = source.lastIndexOf('})();');
  if (marker < 0) throw new Error('Unable to locate game IIFE terminator');
  const injected = `\n const __auditHitLog = []; const __auditOriginalPlayerHit = playerHit; playerHit = function(e, base, element='physical'){ __auditHitLog.push({base,element,targetHp:e?.hp}); return __auditOriginalPlayerHit(e,base,element); };
 globalThis.__DRAGONFALL_AUDIT__ = {
    player, classes, equipment, inventory, stash, GREEN_SET_CATALOG, GREEN_SET_NAMES,
    enemies, skillCD, amazonSkillBar, assassinSkillBar, barbarianSkillBar, necromancerSkillBar, druidSkillBar, paladinSkillBar, sorceressSkillBar, necromancerSkillRanks, druidSkillRanks, sorceressSkillRanks, skillTraps,
    setEnemies: (v) => { enemies = v; }, getEnemies: () => enemies, setStarted: (v) => { started = !!v; }, update, updateSummonFollow, updateCombatAllies, setSkillBar: (classId,slot,id) => { const m={amazon:amazonSkillBar,assassin:assassinSkillBar,barbarian:barbarianSkillBar,necromancer:necromancerSkillBar,druid:druidSkillBar,paladin:paladinSkillBar,sorceress:sorceressSkillBar}; m[classId][slot]=id; },
    getHitLog: () => __auditHitLog.slice(), clearHitLog: () => { __auditHitLog.length=0; },
    AMAZON_SKILLS, BARBARIAN_SKILLS, ASSASSIN_SKILLS, NECROMANCER_SKILLS, PALADIN_SKILLS, DRUID_SKILLS, SORCERESS_SKILLS, necromancerSkillBar, druidSkillBar, sorceressSkillBar,
    RUNEWORDS, RUNE_LIST, GEM_DATA, D2_BASE_CATALOG, UNIQUE_CATALOG, affixPool,
    gemEffectForSlot, runeSocketStats, socketBonus, detectRuneword, equipItem, unequipItem,
    recalcStats, effectiveResist, incomingDamage, playerHit, gainXP, addStat, save, restore, localStorage,
    effectiveSkillRank, classSkillTreeBonus, classSkillSynergyBonus, classSkillSynergyMultiplier, classSkillSynergyBonusFromSource, amazonPassiveRank, assassinPassiveRank, barbarianPassiveRank, necromancerEffectiveRank, druidEffectiveRank, paladinEffectiveRank, sorceressEffectiveRank, castTreeSkill, castBarbarianSkill, castNecromancerSkill, castDruidSkill, castPaladinSkill, castSorceressSkill, summonCombatAlly, nearestSummonTauntTarget, addPersistentTrap, getSkillTraps:()=>skillTraps, skillProjectiles,
    setSkillStats, assassinStatWithSynergy, barbarianStat, necromancerStat, paladinStat, druidStat, sorceressStat,
    amazonSkillRanks, assassinSkillRanks, barbarianSkillRanks, necromancerSkillRanks, druidSkillRanks, paladinSkillRanks, sorceressSkillRanks, barbarianSkillBar, sorceressSkillBar,
    setDifficultyTier: (v) => { difficultyTier = v; }, enterArea, openWaypoint, getWaypointProgress:()=>JSON.parse(JSON.stringify(waypointProgress)), getAreaVisitedByDifficulty:()=>JSON.parse(JSON.stringify(areaVisitedByDifficulty)), getModalHtml:()=>document.getElementById('modal').querySelector('section').innerHTML, openSkillTree, handleSkillTreeModalClick, getModalVisible:()=>document.getElementById('modal').classList.contains('visible'),
    getSnapshot: () => JSON.parse(JSON.stringify({player, equipment, inventory, stash, skillRanks, amazonSkillRanks, assassinSkillRanks, barbarianSkillRanks, necromancerSkillRanks, druidSkillRanks, paladinSkillRanks, sorceressSkillRanks, difficultyTier, skillTreeBonuses:player.skillTreeBonuses}))
  };\n`;
  source = source.slice(0, marker) + injected + source.slice(marker);
  const elements = new Map();
  const document = {
    hidden: false,
    getElementById(id){if(!elements.has(id))elements.set(id,makeElement(id));return elements.get(id);},
    querySelectorAll(){return [];},
    createElement(tag){return makeElement(tag);},
    addEventListener(){}, removeEventListener(){},
    body: makeElement('body'), documentElement: makeElement('html')
  };
  const storage = new Map();
  const localStorage = {
    getItem(k){return storage.has(k)?storage.get(k):null;},
    setItem(k,v){storage.set(k,String(v));}, removeItem(k){storage.delete(k);}
  };
  class FakeImage { constructor(){this.width=1;this.height=1;this.complete=false;} set src(v){this._src=v;} get src(){return this._src;} }
  const sandbox = {
    console, document, localStorage, Image: FakeImage,
    navigator: {}, location: {protocol:'file:',href:'file:///index.html'},
    innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1,
    matchMedia(){return {matches:false,addEventListener(){}};},
    addEventListener(){}, removeEventListener(){},
    requestAnimationFrame(){return 1;}, cancelAnimationFrame(){},
    setTimeout(){return 1;}, clearTimeout(){},
    performance: {now(){return 0;}},
    getComputedStyle(){return {getPropertyValue(){return '0';}};},
    alert(){}, confirm(){return true;}, prompt(){return null;}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.Math = Object.create(Math);
  sandbox.Math.random = options.random || (()=>0.5);
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, {filename:'game.js',timeout:5000});
  return sandbox.__DRAGONFALL_AUDIT__;
}

module.exports = { loadGameSnapshot };
