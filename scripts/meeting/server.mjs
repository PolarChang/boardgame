// Isolated real Next -> HTTP service -> private Blob verification environment.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import dotenv from 'dotenv';
import {get,put,del} from '../../tmp/meeting-release-service/node_modules/@vercel/blob/dist/index.js';
import {clubHandler} from '../../src/meeting-service/lib/meet.js';

const root=process.cwd(),release=process.env.MEETING_CANDIDATE_DIR||root+'/tmp/meeting-release-boardgame';
const config=dotenv.parse(readFileSync(root+'/tmp/meeting-release-boardgame/.env.production.local'));
const blob=dotenv.parse(readFileSync(root+'/tmp/meeting-release-service/.env.production.local'));
const bridge=dotenv.parse(readFileSync(root+'/tmp/meeting-bridge.env.local'));
Object.assign(process.env,bridge,{BLOB_READ_WRITE_TOKEN:blob.BLOB_READ_WRITE_TOKEN});
const path='verification/meeting/'+randomUUID()+'.json';
const invite=randomBytes(32).toString('hex');
const db={members:{[createHash('sha256').update(invite).digest('hex')]:{name:'整合驗收玩家',active:true}},events:[],catalog:[]};
await put(path,JSON.stringify(db),{access:'private',addRandomSuffix:false,contentType:'application/json'});
mkdirSync(root+'/tmp/meeting-verification',{recursive:true});
writeFileSync(root+'/tmp/meeting-verification/session.env.local',`INVITE=${invite}\nBLOB_PATH=${path}\n`);
const handler=clubHandler(path,{get,put});
const server=createServer(async(req,res)=>{
 try{
  let data='';for await(const chunk of req){data+=chunk;if(data.length>1000000)throw Error('Request too large')}
  req.body=data?JSON.parse(data):{};
  // Only the isolated calibration server can inject this known authorization defect.
  if(process.env.MEETING_CALIBRATION_FAULT==='player-admin'&&req.body.action==='create'&&!req.headers['x-meeting-admin'])req.headers['x-meeting-admin']=bridge.MEETING_ADMIN_BRIDGE_SECRET;
  res.status=s=>{res.statusCode=s;return res};res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))};
  await handler(req,res);
 }catch{res.statusCode=500;res.end('{}')}
});
await new Promise(resolve=>server.listen(3032,'127.0.0.1',resolve));
const sessionBackend=process.env.MEETING_SESSION_BACKEND_URL;
const collection= sessionBackend ? {VERCEL:"0", KNOWLEDGE_PRIVATE_API_URL:sessionBackend, KNOWLEDGE_PRIVATE_API_KEY:"integration-only", COLLECTION_SESSION_KEY:"integration-collection-only"} : {};
const child=spawn(process.execPath,[root+'/node_modules/next/dist/bin/next','dev',release,'--port','3031'],{cwd:release,env:{...process.env,...config,...bridge,...collection,MEETING_SERVICE_URL:'http://127.0.0.1:3032/api/club',NEXT_TELEMETRY_DISABLED:'1'},stdio:'inherit',windowsHide:true});
let stopping=false;
async function stop(){if(stopping)return;stopping=true;child.kill();server.close();try{await del(path)}catch{}process.exit()}
process.on('SIGTERM',stop);process.on('SIGINT',stop);child.on('exit',stop);
console.log('Isolated meeting verification started (real private Blob, dedicated namespace).');
