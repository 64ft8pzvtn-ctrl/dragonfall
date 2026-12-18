#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const testDir=path.join(__dirname,'tests');
const testFiles=fs.readdirSync(testDir).filter(x=>x.endsWith('.test.js')).sort().map(x=>path.join('audit','tests',x));
function run(label,args,extraEnv={}){
  console.log(`\n=== ${label} ===`);
  const r=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit',windowsHide:true,env:{...process.env,...extraEnv}});
  if(r.error){console.error(r.error);process.exit(1)}
  if(r.status!==0){console.error(`FAILED: ${label} (exit ${r.status})`);process.exit(r.status||1)}
}
run('项目字段、词缀和重复聚合键扫描',['audit/scan-project.js']);
run('210 技能施放探针（player.damage=100）',['audit/skill-cast-probe.js']);
run('210 技能施放探针（player.damage=0）',['audit/skill-cast-probe.js'],{DF_AUDIT_BASE_DAMAGE:'0',DF_AUDIT_OUTPUT:'skill-cast-probe-zero-weapon.json'});
run('技能协同覆盖扫描',['audit/synergy-coverage.js']);
run('技能面板/实战差异扫描（player.damage=100）',['audit/skill-panel-diff.js']);
run('技能面板/实战差异扫描（player.damage=0）',['audit/skill-panel-diff.js'],{DF_AUDIT_PROBE_FILE:'skill-cast-probe-zero-weapon.json',DF_AUDIT_OUTPUT:'skill-panel-diff-zero-weapon.json'});
run('独立参考与差分回归测试',['--test',...testFiles]);
console.log('\nDragonfall numeric audit completed successfully. Review unresolved candidates in audit/reports before changing formulas.');
