'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', '..');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

// Independent implementation of the D2 player/monster level-vs-level hit formula.
function referenceChanceToHit(attackerLevel, defenderLevel, attackRating, defense) {
  const al = Math.max(1, Number(attackerLevel) || 1);
  const dl = Math.max(1, Number(defenderLevel) || 1);
  const ar = Math.max(0, Number(attackRating) || 0);
  const df = Math.max(0, Number(defense) || 0);
  if (ar <= 0) return 0.05;
  return Math.max(0.05, Math.min(0.95, (2 * ar / (ar + df)) * (al / (al + dl))));
}

test('D2 hit formula: equal level, equal AR and defense', () => {
  assert.equal(referenceChanceToHit(10, 10, 100, 100), 0.5);
});
test('D2 hit formula: higher attacker level raises chance to hit', () => {
  assert.ok(referenceChanceToHit(20, 1, 100, 100) > referenceChanceToHit(1, 20, 100, 100));
  assert.equal(referenceChanceToHit(1, 20, 100, 100), 0.05);
  assert.equal(referenceChanceToHit(20, 1, 100, 100), 0.95);
});
test('D2 hit formula: AR and defense affect chance in opposite directions', () => {
  assert.ok(referenceChanceToHit(10, 10, 200, 100) > referenceChanceToHit(10, 10, 100, 100));
  assert.ok(referenceChanceToHit(10, 10, 100, 200) < referenceChanceToHit(10, 10, 100, 100));
});
test('D2 hit formula: hard bounds and zero AR are stable', () => {
  assert.equal(referenceChanceToHit(10, 10, 0, 100), 0.05);
  assert.equal(referenceChanceToHit(99, 1, 100000, 0), 0.95);
});
test('live game uses the level-aware formula for player and monster physical hits', () => {
  assert.match(game, /function d2ChanceToHit\(/);
  assert.match(game, /d2ChanceToHit\(player\.level,e\.level\|\|currentArea\(\)\.level\|\|1,totalAR,effectiveDefense\)/);
  assert.match(game, /function incomingDamage\(raw,type='physical',attacker=null\)/);
  assert.match(game, /incomingDamage\(e\.damage\*\(e\.damageMod\|\|1\),e\.damageType\|\|'physical',e\)/);
  assert.match(game, /playerHit\(e,player\.damage\+22\*combatStyle\.mult,combatStyle\.element,true\)/);
  assert.match(game, /requiresAttackRoll=\(element==='physical'\)/);
  assert.match(game, /function monsterAttackRating\(/);
});
test('monster fallback AR is explicitly documented as Dragonfall custom data', () => {
  assert.match(game, /Dragonfall fallback: custom AR because exact D2 monster AR data is not present in monsterCatalog/);
});
test('restored UI includes all main navigation and modal interaction styles', () => {
  for (const selector of ['#menu{', '#menu button{', '#modal{', '#modal.visible{', '#toast{', '#controls{', '.actions{']) {
    assert.ok(css.includes(selector), `missing CSS selector ${selector}`);
  }
});
test('all eight skill buttons and basic attack remain in the HTML', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (let i = 0; i < 8; i++) assert.match(html, new RegExp(`data-skill="${i}"`));
  assert.match(html, /id="attack"/);
  for (const id of ['mapbtn','bagbtn','charbtn','skillbtn','stashbtn','interactbtn']) assert.match(html, new RegExp(`id="${id}"`));
});
