'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGameSnapshot } = require('../adapter/load-game-snapshot');

test('all seven profession trees contain 30 unique skills with resolvable prerequisites', () => {
  const g = loadGameSnapshot();
  const trees = ['AMAZON_SKILLS','BARBARIAN_SKILLS','ASSASSIN_SKILLS','NECROMANCER_SKILLS','PALADIN_SKILLS','DRUID_SKILLS','SORCERESS_SKILLS'];
  for (const name of trees) {
    const rows = g[name];
    assert.equal(rows.length,30,`${name} count`);
    const ids = new Set(rows.map(x=>x.id));
    assert.equal(ids.size,rows.length,`${name} duplicate IDs`);
    for (const row of rows) {
      assert.ok(row.id && row.name,`${name} missing ID/name`);
      assert.ok(Number.isFinite(row.level) && row.level>=1 && row.level<=30,`${name}:${row.id} invalid level`);
      for (const prereq of row.prereq||[]) assert.ok(ids.has(prereq),`${name}:${row.id} unresolved prerequisite ${prereq}`);
    }
  }
});

test('all green set items have valid slots, names and required levels', () => {
  const g = loadGameSnapshot();
  const validSlots = new Set(['weapon','weapon2','helm','armor','shield','gloves','boots','belt','amulet','ring']);
  let total=0;
  for (const [setName,def] of Object.entries(g.GREEN_SET_CATALOG)) {
    assert.ok(Array.isArray(def.items) && def.items.length>0,`${setName} empty`);
    for (const item of def.items) {
      total++;
      assert.ok(item.name,`${setName} missing item name`);
      assert.ok(validSlots.has(item.slot),`${setName}/${item.name} invalid slot ${item.slot}`);
      assert.ok(Number.isFinite(item.req) && item.req>=0,`${setName}/${item.name} invalid req`);
      assert.ok(item.stats && typeof item.stats==='object',`${setName}/${item.name} missing stats object`);
    }
  }
  assert.equal(Object.keys(g.GREEN_SET_CATALOG).length,32);
  assert.equal(total,127);
});

test('runeword definitions have valid rune sequences and slot restrictions', () => {
  const g = loadGameSnapshot();
  const validSlots = new Set(['weapon','weapon2','armor','helm','shield']);
  for (const rw of g.RUNEWORDS) {
    assert.ok(rw.name && rw.runes.length>0,`invalid runeword ${rw.name}`);
    for (const id of rw.runes) assert.ok(Number.isInteger(id)&&id>=0&&id<g.RUNE_LIST.length,`${rw.name} invalid rune ${id}`);
    for (const slot of rw.slots) assert.ok(validSlots.has(slot),`${rw.name} invalid slot ${slot}`);
    assert.ok(rw.stats && typeof rw.stats==='object',`${rw.name} missing stats`);
  }
});

test('gem definitions provide slot-specific effects for all seven gem families', () => {
  const g = loadGameSnapshot();
  assert.equal(Object.keys(g.GEM_DATA).length,7);
  for (const [color,data] of Object.entries(g.GEM_DATA)) {
    for (const slot of ['weapon','armor','helm','shield']) {
      assert.ok(Array.isArray(data[slot]),`${color}/${slot} missing effect table`);
      for (const row of data[slot]) assert.equal(row.length,5,`${color}/${slot} effect row should define five tiers`);
    }
  }
});

test('rune and gem socket effects are slot-sensitive and feed equipment aggregation', () => {
  const g = loadGameSnapshot();
  const rubyWeapon = g.gemEffectForSlot('ruby',4,'weapon').stats;
  const rubyArmor = g.gemEffectForSlot('ruby',4,'armor').stats;
  assert.notDeepEqual(rubyWeapon,rubyArmor);
  const elWeapon = g.runeSocketStats(0,'weapon');
  const elArmor = g.runeSocketStats(0,'armor');
  assert.equal(elWeapon.attackRating,50);
  assert.equal(elArmor.armor,15);
  g.equipment.weapon = {id:'audit-spirit',slot:'weapon',sockets:4,stats:{},socketed:[6,9,8,10].map((runeId)=>({specialKind:'rune',runeId}))};
  g.recalcStats();
  assert.equal(g.equipment.weapon.runeword,'精神 Spirit');
  assert.equal(g.player.allSkills,2);
  assert.equal(g.player.castSpeed,25);
});

test('runeword detection rejects wrong rune order and unsupported slots', () => {
  const g = loadGameSnapshot();
  const wrongOrder = {slot:'weapon',sockets:4,socketed:[9,6,8,10].map(runeId=>({specialKind:'rune',runeId}))};
  const wrongSlot = {slot:'shield',sockets:4,socketed:[6,9,8,10].map(runeId=>({specialKind:'rune',runeId}))};
  assert.equal(g.detectRuneword(wrongOrder),null);
  assert.equal(g.detectRuneword(wrongSlot),null);
});
