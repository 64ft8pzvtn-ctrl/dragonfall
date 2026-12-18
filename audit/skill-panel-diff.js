#!/usr/bin/env node
'use strict';
const fs=require('node:fs');const path=require('node:path');
const probeFile=process.env.DF_AUDIT_PROBE_FILE||'skill-cast-probe.json';
const probe=JSON.parse(fs.readFileSync(path.join(__dirname,'reports',probeFile),'utf8'));
const rows=[];
for(const s of probe.skills){
  const text=s.statText||'';
  const ranges=[...text.matchAll(/(Fire|Cold|Lightning|Poison|Magic|Holy Bolt)?\s*Damage\s*[:：]\s*([\d.]+)\s*[-–]\s*([\d.]+)/gi)].map(m=>({label:(m[1]||'generic').toLowerCase(),min:Number(m[2]),max:Number(m[3])}));
  if(!ranges.length)continue;
  const actual=[...s.hitLog.map(x=>({value:x.base,element:(x.element||'physical').toLowerCase(),source:'hit'})),...s.projectiles.map(x=>({value:x.damage,element:(x.element||'physical').toLowerCase(),source:'projectile'}))].filter(x=>Number.isFinite(x.value));
  if(!actual.length)continue;
  for(const r of ranges){
    const typeMap={ 'holy bolt':'magic' };
    const expectedType=typeMap[r.label]||r.label;
    const candidates=expectedType==='generic'?actual:actual.filter(x=>x.element===expectedType);
    if(!candidates.length)continue;
    const maxActual=Math.max(...candidates.map(x=>x.value));
    const minActual=Math.min(...candidates.map(x=>x.value));
    const ratioHigh=r.max>0?maxActual/r.max:null;
    const ratioLow=r.min>0?minActual/r.min:null;
    const mismatch=(maxActual>r.max*1.5)||(maxActual<r.min*.5);
    rows.push({classId:s.classId,skillId:s.id,skillName:s.name,displayType:r.label,displayMin:r.min,displayMax:r.max,actualMin:Number(minActual.toFixed(4)),actualMax:Number(maxActual.toFixed(4)),actualSources:[...new Set(candidates.map(x=>x.source))],ratioHigh:ratioHigh===null?null:Number(ratioHigh.toFixed(3)),ratioLow:ratioLow===null?null:Number(ratioLow.toFixed(3)),mismatch,statText:text});
  }
}
const report={projectVersion:'2.19',baseDamage:probe.baseDamage,generatedAt:new Date().toISOString(),skillsProbed:probe.skillCount,comparableRanges:rows.length,mismatchCandidates:rows.filter(x=>x.mismatch).length,comparisons:rows};
const out=path.join(__dirname,'reports',process.env.DF_AUDIT_OUTPUT||'skill-panel-diff.json');fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify({skillsProbed:report.skillsProbed,comparableRanges:report.comparableRanges,mismatchCandidates:report.mismatchCandidates,output:out},null,2));
