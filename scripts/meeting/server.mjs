// Isolated Next + FastAPI collection sessions and real meeting HTTP handler.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { clubHandler } from "../../src/meeting-service/lib/meet.js";

const root = process.cwd();
const directory = root + "/tmp/meeting-verification";
mkdirSync(directory, { recursive: true });
const bridge = { MEETING_ADMIN_BRIDGE_SECRET: randomBytes(32).toString("hex") };
Object.assign(process.env, bridge);
const path = "verification/meeting/" + randomUUID() + ".json";
const file = directory + "/" + path.split("/").pop();
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
// Single local service process. Keep the conditional read/write synchronous.
const local = {
  async get() {
    const stream = readFileSync(file);
    return { stream, blob: { etag: digest(stream) } };
  },
  async put(_path, bytes, { ifMatch }) {
    if (existsSync(file) && digest(readFileSync(file)) !== ifMatch) throw Error("etag mismatch");
    writeFileSync(file, bytes);
  },
};
const cloud = process.env.MEETING_VERIFICATION_STORAGE === "blob";
if (cloud) {
  process.env.BLOB_READ_WRITE_TOKEN = dotenv.parse(readFileSync(root + "/tmp/meeting-release-service/.env.production.local")).BLOB_READ_WRITE_TOKEN;
}
const storage = cloud ? await import("../../tmp/meeting-release-service/node_modules/@vercel/blob/dist/index.js") : local;
const { get, put } = storage;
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
await new Promise(resolve => server.listen(3032, '127.0.0.1', resolve));
server.unref();
console.log("Meeting verification storage:", cloud ? "private Blob" : "local file");
if (cloud) {
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => storage.del(path));
}
process.env.KNOWLEDGE_VERIFICATION_MODE = "meeting";
await import("../verification/integration-server.mjs");
