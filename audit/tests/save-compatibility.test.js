'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGameSnapshot } = require('../adapter/load-game-snapshot');

test('2.25 saves use version 54 and preserve the existing localStorage key', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const raw=g.localStorage.getItem('dragonfall-save-v24');
  assert.ok(raw);
  const data=JSON.parse(raw);
  assert.equal(data.version,54);
  assert.equal(data.releaseVersion,'2.25');
});

test('2.18 version 47 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=47; data.releaseVersion='2.18';
  data.player.level=27;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,27);
});

test('2.19 version 48 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=48; data.releaseVersion='2.19';
  data.player.level=31;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,31);
});

test('2.20 version 49 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=49; data.releaseVersion='2.20';
  data.player.level=35;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,35);
});

test('2.21 version 50 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=50; data.releaseVersion='2.21';
  data.player.level=42;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,42);
});


test('2.24 version 53 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=53; data.releaseVersion='2.24';
  data.player.level=49;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,49);
});

test('2.23 version 52 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=52; data.releaseVersion='2.23';
  data.player.level=48;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,48);
});

test('2.22 version 51 save remains readable after the 2.25 version bump', () => {
  const g=loadGameSnapshot();
  g.save(false);
  const data=JSON.parse(g.localStorage.getItem('dragonfall-save-v24'));
  data.version=51; data.releaseVersion='2.22';
  data.player.level=46;
  g.localStorage.setItem('dragonfall-save-v24',JSON.stringify(data));
  assert.equal(g.restore(),true);
  assert.equal(g.player.level,46);
});

test('entering an act town automatically activates its waypoint in the current difficulty', () => {
  const g=loadGameSnapshot();
  g.setDifficultyTier(1);
  g.enterArea('a1-01',false);
  const progress=g.getWaypointProgress();
  assert.equal(progress[1]['a1-01'],true);
  assert.equal(progress[0]['a1-01'],undefined);
});


test('waypoint panel lists the five named act towns in act order', () => {
  const g=loadGameSnapshot();
  g.openWaypoint();
  const html=g.getModalHtml();
  const towns=['罗格营地','鲁高因','库拉斯特海港','群魔堡垒','哈洛加斯'];
  let previous=-1;
  for(const town of towns){
    const at=html.indexOf(town);
    assert.ok(at>=0, `missing town ${town}`);
    assert.ok(at>previous, `${town} is out of act order`);
    previous=at;
  }
});
