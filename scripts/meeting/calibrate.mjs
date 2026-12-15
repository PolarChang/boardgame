import {spawn} from 'node:child_process';
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
const root=process.cwd(),records=[];
for(const fault of ['none','player-admin']){
 const code=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','scripts/meeting/playwright.config.ts','--project','desktop'],{cwd:root,env:{...process.env,MEETING_CALIBRATION_FAULT:fault},stdio:'inherit',windowsHide:true});
  child.on('error',reject);child.on('exit',resolve);
 });
 const report=JSON.parse(await readFile('tmp/meeting-verification/results.json','utf8'));
 const messages=[];
 function visit(suite){for(const spec of suite.specs||[])for(const t of spec.tests||[])for(const r of t.results||[])messages.push(...(r.errors||[]).map(e=>e.message||''));for(const s of suite.suites||[])visit(s)}
 for(const suite of report.suites||[])visit(suite);
 const pass=fault==='none'?code===0&&report.stats.expected===2&&report.stats.unexpected===0&&report.stats.skipped===0:code===1&&report.stats.expected===1&&report.stats.unexpected===1&&report.stats.skipped===0&&messages.some(s=>s.includes('player management denial: create'));
 const destination='tmp/meeting-verification/calibration/'+fault;
 await mkdir(destination,{recursive:true});
 await cp('tmp/meeting-verification/report',destination+'/report',{recursive:true});
 await cp('tmp/meeting-verification/results.json',destination+'/results.json');
 records.push({fault,exitCode:code,stats:report.stats,result:pass?'PASS':'FAIL',expectedAssertion:fault==='none'?'complete flow':'player management denial: create'});
 await writeFile('tmp/meeting-verification/calibration/summary.json',JSON.stringify(records,null,2));
 if(!pass)throw Error('Meeting verifier calibration failed: '+fault);
}
console.log('Meeting calibration PASS: valid flow passes and the injected player authorization defect is caught at its expected assertion.');
