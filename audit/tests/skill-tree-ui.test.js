'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadGameSnapshot}=require('../adapter/load-game-snapshot');

const classes=['amazon','assassin','barbarian','necromancer','druid','sorceress','paladin'];
const attr={amazon:'amazonTree',assassin:'assassinTree',barbarian:'barbarianTree',necromancer:'necromancerTree',druid:'druidTree',sorceress:'sorceressTree',paladin:'paladinTree'};
const skillAttr={amazon:'amazon-skillup',assassin:'assassin-skillup',barbarian:'barbarian-skillup',necromancer:'necromancer-skillup',druid:'druid-skillup',sorceress:'sorceress-skillup',paladin:'paladin-skillup'};
function clickTarget(selector,button){const needle=selector.startsWith('[')?selector.slice(1,-1):selector;return {target:{closest(q){return q===selector||q.includes(needle)?button:null;}}};}

test('all seven classes render three independent skill-tree tabs and ten skills per branch',()=>{
 const g=loadGameSnapshot();
 for(const cls of classes){
  g.player.classId=cls;
  for(let tree=0;tree<3;tree++){
   g.openSkillTree();
   const before=g.getModalHtml();
   const tabs=[...before.matchAll(new RegExp(`data-${cls}-tree="[0-2]"`,'g'))];
   assert.equal(tabs.length,3,`${cls}: expected three tree tabs`);
   const button={dataset:{[attr[cls]]:String(tree)}};
   const result=g.handleSkillTreeModalClick(clickTarget(`[data-${cls}-tree]`,button));
   assert.equal(result,'tree',`${cls}: tree ${tree} click should be handled`);
   const html=g.getModalHtml();
   assert.match(html,new RegExp(`class="chapter-tab active" data-${cls}-tree="${tree}"`),`${cls}: tree ${tree} should become active`);
   const cards=[...html.matchAll(new RegExp(`data-${skillAttr[cls]}="`,'g'))];
   assert.equal(cards.length,10,`${cls}: tree ${tree} should render ten skills`);
  }
 }
});

test('skill tree modal can close and reopen repeatedly without losing its click route',()=>{
 const g=loadGameSnapshot();
 g.player.classId='druid';
 for(let i=0;i<5;i++){
  g.openSkillTree();
  assert.equal(g.getModalVisible(),true,`open ${i+1}`);
  const closed=g.handleSkillTreeModalClick(clickTarget('#closemodal',{dataset:{}}));
  assert.equal(closed,'close');
  assert.equal(g.getModalVisible(),false,`close ${i+1}`);
  const reopened=g.handleSkillTreeModalClick(clickTarget('#open-skill-from-char',{dataset:{}}));
  assert.equal(reopened,'open');
  assert.equal(g.getModalVisible(),true,`reopen ${i+1}`);
  assert.match(g.getModalHtml(),/Druid Skill Trees/);
 }
});

test('a tree-tab click from another class is ignored instead of corrupting the active tree',()=>{
 const g=loadGameSnapshot();
 g.player.classId='druid';
 g.openSkillTree();
 const button={dataset:{sorceressTree:'2'}};
 assert.equal(g.handleSkillTreeModalClick(clickTarget('[data-sorceress-tree]',button)),false);
 assert.match(g.getModalHtml(),/Druid Skill Trees/);
});
