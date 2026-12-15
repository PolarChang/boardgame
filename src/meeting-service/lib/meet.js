import {createHash,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {flushNotionMeeting,queueLinkedPlayer,queueNotionEvent} from './notion-sync.js';

const hash=s=>createHash('sha256').update(s).digest('hex');
const key=()=>randomBytes(32).toString('hex');
const validKey=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const clean=(s,max=180)=>String(s??'').trim().slice(0,max);
const time=s=>Date.parse(s+'+08:00');
const fail=(m,status=400)=>{throw Object.assign(new Error(m),{status})};
const assert=(ok,m)=>{if(!ok)fail(m)};
const positive=e=>e.rows.filter(r=>r.status==='正取');
const capacity=e=>e.capacity??6;
const minPlayers=e=>Math.min(e.minPlayers??4,capacity(e));
const eventFee=e=>e.fee??300;
const waiting=e=>e.rows.filter(r=>r.status==='候補');
const party=(e,row)=>row.groupId?e.rows.filter(entry=>entry.groupId===row.groupId&&entry.status===row.status):[row];
const partyKey=row=>row.groupId||row.id;
const TEACHING_ROLES=new Set(['','need_teaching','played','can_teach']);
function parseTeachingRole(value){
 const role=clean(value,24);
 assert(TEACHING_ROLES.has(role),'無效的教學需求選項');
 return role;
}
function attachReservedRows(db,uid,playerId){
 for(const event of db.events){
 const queued=event.rows.find(row=>row.notionPlayerId===playerId&&row.status!=='取消');
 if(queued&&!event.rows.some(row=>row.uid===uid&&row.status!=='取消'))queued.uid=uid;
 }
}
const fee=(r,e)=>r.due??(r.status==='正取'?(e?eventFee(e):300):0);
function preferences(body){
 const list=['輕','中','重'].filter(x=>Array.isArray(body.pref)&&body.pref.includes(x));
 assert(list.length,'請選擇策略程度');return list.join('、');
}
function cutoff(e,now){
 if(e.draft||e.done||e.closed||e.cutoff||now<time(e.deadline))return;
 e.cutoff={deadline:e.deadline,count:positive(e).length};
 const min=minPlayers(e),stopBelow=min>=3?min-1:min;
 if(e.cutoff.count<stopBelow&&!e.reached&&!e.published){e.closed=true;e.log.push('截止時少於 '+stopBelow+' 位玩家，已停辦')}
}
function computeMemberStats(db){
 const stats={};
 for(const event of db.events){
  for(const row of event.rows){
   if(!row.uid)continue;
   const entry=stats[row.uid]??={attended:0,absent:0,cancelled:0};
   if(row.attend==='到場')entry.attended++;
   else if(row.attend==='缺席')entry.absent++;
   if(row.status==='取消')entry.cancelled++;
  }
 }
 return stats;
}
function projectTables(e){
 const active=positive(e);
 return (e.tables||[]).map(t=>({
  id:t.id,name:t.name,game:t.game||'',capacity:t.capacity,minutes:t.minutes||0,backups:t.backups||[],
  selectedCount:active.filter(r=>r.preferredTable===t.id).length,
 }));
}
// Existing published events use their live rows until the first draft edit.
function publishedRoster(e){
 return {
  seats:Object.fromEntries(positive(e).map(row=>[row.id,row.table||''])),
  tables:structuredClone(e.tables||[]),featuredGame:e.featuredGame||'',backupGame:e.backupGame||'',
  teachingMinutes:e.teachingMinutes||0,teachingMode:e.teachingMode||'',
  address:e.address,travel:e.travel,arrivalContact:e.arrivalContact,teachingStart:e.teachingStart,gameNotes:e.gameNotes,
 };
}
function playerView(event){
 const {lastPublication,rosterVersion,publishedRoster:saved,...view}=event;
 if(!event.published||!saved)return view;
 const {seats,...plan}=saved;
 return {...view,...plan,rows:event.rows.map(row=>({...row,table:seats[row.id]||''}))};
}
function publicShowcase(db,now=Date.now()){
 return {
  public:true,
  events:db.events
   .filter(e=>!e.draft&&!e.closed&&!e.done&&time(e.start)>=now)
   .map(playerView)
   .sort((a,b)=>a.start.localeCompare(b.start))
   .map(e=>({
    id:e.id,title:e.title,area:e.area,start:e.start,end:e.end,deadline:e.deadline,
    capacity:capacity(e),minPlayers:minPlayers(e),fee:eventFee(e),
    count:positive(e).length,waiting:waiting(e).length,
    confirmed:!!e.confirmed,published:!!e.published,reached:!!e.reached,
    featuredGame:'',backupGame:'',
    teachingMinutes:e.teachingMinutes||0,teachingMode:e.teachingMode||'',
    nearby:e.nearby||'',venueType:e.venueType||'',
    tables:[],
   })),
 };
}
function assignedTable(event,row){
 const label=typeof row.table==='string'?row.table.trim():'';
 if(!label)return undefined;
 const tables=event.tables||[];
 return tables.find(table=>table.name===label)
  ||tables.filter(table=>label.startsWith(table.name)&&/^[｜|]/.test(label.slice(table.name.length).trimStart()))
   .sort((a,b)=>b.name.length-a.name.length)[0];
}
function project(db,admin,uid){
 const voterKey=uid||(admin?'__admin__':'');
 return {admin,catalog:db.catalog||[],profile:db.members[uid],...(admin?{members:db.members,memberStats:computeMemberStats(db)}:{}),
 events:db.events.filter(e=>admin||!e.draft).map(event=>{
 const e=admin?event:playerView(event);
 const {rows,address,travel,gameNotes,arrivalContact,teachingStart,wishes:rawWishes,tables:rawTables,...basic}=e;
 if(admin){
  delete basic.publishedRoster;
  delete basic.lastPublication;
  basic.rosterVersion=event.rosterVersion??0;
  basic.publicationId=event.lastPublication?.id;
 }
 const me=rows.findLast(r=>r.uid===uid),qualified=me?.status==='正取'&&e.published&&!e.closed;
 const mine=qualified?assignedTable(e,me):undefined;
 if(!admin){
  basic.featuredGame=mine?.game||'';
  basic.backupGame='';
  basic.log=[];
 }
 const queue=[...new Set(waiting(e).map(partyKey))];
 const companions=me?.groupId?party(e,me).filter(row=>row!==me).map(row=>({id:row.id,name:row.name,table:admin||mine&&assignedTable(e,row)===mine?row.table:'',changeRequest:row.changeRequest,changeResult:row.changeResult})):[];
 const removedCompanions=me?.groupId&&me.status!=='取消'?rows.filter(row=>row.groupId===me.groupId&&row.status==='取消').map(row=>row.name):[];
 const attendees=rows.filter(r=>admin?(r.status==='正取'||r.status==='候補'):mine&&r.status==='正取'&&assignedTable(e,r)===mine).map(r=>({
  name:r.name,status:r.status,pref:r.pref||'',teachingRole:r.teachingRole||'',preferredTable:admin?r.preferredTable||'':mine.id,
 }));
 const wishes=(rawWishes||[]).map(w=>({
  id:w.id,game:w.game,voteCount:(w.votes||[]).length,votedByMe:!!voterKey&&(w.votes||[]).includes(voterKey),
 })).sort((a,b)=>b.voteCount-a.voteCount);
 return {...basic,capacity:capacity(e),minPlayers:minPlayers(e),fee:eventFee(e),count:positive(e).length,waiting:rows.filter(r=>r.status==='候補').length,
 attendees,wishes,tables:projectTables(e).filter(t=>admin||t.id===mine?.id),
 ...(admin||qualified?{address,travel,gameNotes,arrivalContact,teachingStart}:{}),...(admin?{rows:rows.map(row=>({...row,assignedTableId:assignedTable(e,row)?.id})),gatheringPageId:db.notionGatherings?.[e.id]}:{}),
 me:me?{status:me.status,pref:me.pref,wish:me.wish||'',teachingRole:me.teachingRole||'',preferredTable:admin?me.preferredTable||'':mine?.id||'',table:qualified?me.table:'',
 cancellationRequested:!!me.cancellationRequestedAt,
 ...(companions.length?{companions}:{}),...(removedCompanions.length?{removedCompanions}:{}),
 ...(me.status==='候補'?{waitPosition:queue.indexOf(partyKey(me))+1}:{})}:null};
 })};
}
function timetable(b){
 const result={};for(const k of ['title','area','start','end','deadline'])result[k]=clean(b[k]);
 if(b.draft){
 assert(result.title&&Number.isFinite(time(result.start))&&(!result.end||time(result.start)<time(result.end))&&(!result.deadline||time(result.deadline)<=time(result.start)),'請確認草稿名稱與時間');
 return result;
 }
 assert(result.title&&time(result.deadline)<=time(result.start)&&time(result.start)<time(result.end),'請確認名稱與時間');return result;
}
function eventCapacity(value){
 const count=Number(value??6);
 assert(Number.isInteger(count)&&count>=1&&count<=20,'名額須為 1 至 20 位');
 return count;
}
function eventMinPlayers(value,seats){
 if(value===undefined||value===null||value==='')return Math.min(4,seats);
 const min=Number(value);
 assert(Number.isInteger(min)&&min>=1&&min<=seats,'成團人數須為 1 至場次名額之間');
 return min;
}
function eventFeeInput(value){
 if(value===undefined||value===null||value==='')return 300;
 const amount=Number(value);
 assert(Number.isInteger(amount)&&amount>=0&&amount<=100000,'費用須為 0 至 100000 元');
 return amount;
}
function parsePlanMinutes(value){
 const minutes=Number(value||0);
 assert(Number.isInteger(minutes)&&minutes>=0&&minutes<=1440,'預計時長須為 0 至 1440 分鐘');
 return minutes;
}
function parseEventTables(input,existingTables=[]){
 if(input===undefined)return undefined;
 assert(Array.isArray(input)&&input.length<=8,'最多設定 8 桌');
 const existing=Array.isArray(existingTables)?existingTables:[];
 const used=new Set(),names=new Set();
 const norm=value=>clean(value,40).normalize('NFKC').toLowerCase();
 return input.map(item=>{
  const name=clean(item?.name,40);
  const game=clean(item?.game,120);
  const seats=Number(item?.capacity??4);
  assert(name&&!names.has(norm(name)),'桌次名稱不可空白或重複');
  names.add(norm(name));
  assert(Number.isInteger(seats)&&seats>=1&&seats<=10,'每桌人數須為 1 至 10 位');
  let id=clean(item?.id,64);
  if(id&&used.has(id))id='';
  if(!id){
   const key=norm(name);
   const matched=existing.find(prev=>prev?.id&&!used.has(prev.id)&&norm(prev.name)===key);
   if(matched)id=matched.id;
  }
  if(!id)id=randomUUID();
  used.add(id);
  const previous=existing.find(table=>table.id===id);
  const minutes=parsePlanMinutes(item.minutes??previous?.minutes);
  const backupInput=item.backups??previous?.backups??[];
  assert(Array.isArray(backupInput)&&backupInput.length<=8,'每桌最多設定 8 款備選遊戲');
  const backups=backupInput.map(backup=>{
   const game=clean(backup?.game,120);
   assert(game,'請填寫備選遊戲名稱');
   return {game,minutes:parsePlanMinutes(backup.minutes)};
  });
  return {id,name,game,capacity:seats,...(minutes?{minutes}:{}),...(backups.length?{backups}:{} )};
 });
}
function eventDetails(b,existingTables=[]){
 const details={};
 for(const field of ['featuredGame','backupGame','teachingMode','nearby','venueType']){
 if(Object.hasOwn(b,field))details[field]=clean(b[field],120);
 }
 if(Object.hasOwn(b,'teachingMinutes')){
 const minutes=Number(b.teachingMinutes||0);
 assert(Number.isInteger(minutes)&&minutes>=0&&minutes<=1440,'預估時間須為 0 至 1440 分鐘');
 details.teachingMinutes=minutes;
 }
 if(Object.hasOwn(b,'fee'))details.fee=eventFeeInput(b.fee);
 if(Object.hasOwn(b,'tables'))details.tables=parseEventTables(b.tables,existingTables);
 return details;
}
function parseBestPlayers(bestPlayers){
 const nums=new Set();
 for(const part of String(bestPlayers||'').split(/[,、/\s]+/)){
  const range=part.match(/^(\d+)\s*[-–~]\s*(\d+)$/);
  if(range){
   const lo=Number(range[1]),hi=Number(range[2]);
   for(let n=lo;n<=hi&&n<=20;n++)nums.add(n);
  }else if(/^\d+$/.test(part)){
   nums.add(Number(part));
  }
 }
 return nums;
}
function estimateTeachingOverhead(complexity,hasNewbie){
 if(!hasNewbie)return 0;
 const weight=Number(complexity||0);
 if(!Number.isFinite(weight)||weight<=0)return 15;
 if(weight<2.2)return 10;
 if(weight<3.2)return 20;
 return 30;
}
export function recommendTableLineup({games=[],wishes=[],attendees=[],playerCount=4,availableMinutes=90,hasNewbie=false,hasTeacher=true}={}){
 const players=Math.max(1,Number(playerCount)||4);
 const budget=Math.max(15,Number(availableMinutes)||90);
 const norm=s=>String(s||'').trim().normalize('NFKC').toLowerCase();
 const wishMap=new Map();
 for(const w of Array.isArray(wishes)?wishes:[]){
  const key=norm(w?.game);
  if(key)wishMap.set(key,(wishMap.get(key)||0)+Math.max(0,Number(w.voteCount??w.votes?.length??0)));
 }
 const textWishCounts=new Map();
 for(const a of Array.isArray(attendees)?attendees:[]){
  const text=norm(a?.wish);
  if(!text)continue;
  for(const token of text.split(/[,、/／\n]+/).map(norm).filter(Boolean)){
   textWishCounts.set(token,(textWishCounts.get(token)||0)+1);
  }
 }
 const excluded={players:0,time:0,teaching:0};
 const scored=[];
 for(const g of Array.isArray(games)?games:[]){
  const displayName=clean(g?.chineseName||g?.name,120);
  if(!displayName)continue;
  const minP=Number(g?.minPlayers||0);
  const maxP=Number(g?.maxPlayers||0);
  if((minP>0&&players<minP)||(maxP>0&&players>maxP)){excluded.players++;continue}
  const complexity=Number(g?.complexity||g?.weight||0);
  if(hasNewbie&&!hasTeacher&&complexity>=2.5){excluded.teaching++;continue}
  const playTime=Math.max(10,Number(g?.playTime||60));
  const teachingOverhead=estimateTeachingOverhead(complexity,hasNewbie);
  const totalMinutes=playTime+teachingOverhead;
  if(totalMinutes>budget){excluded.time++;continue}
  const keys=[norm(g?.chineseName),norm(g?.name)].filter(Boolean);
  let wishVotes=0,textHits=0;
  for(const k of new Set(keys)){
   wishVotes=Math.max(wishVotes,wishMap.get(k)||0);
   textHits+=textWishCounts.get(k)||0;
  }
  const bestSet=parseBestPlayers(g?.bestPlayers);
  const isBest=bestSet.has(players);
  const fillRatio=Math.min(1,totalMinutes/budget);
  const rating=Number(g?.rating||0);
  const score=wishVotes*100+textHits*35+(isBest?25:0)+Math.round(fillRatio*20)+Math.min(10,rating);
  const reasons=[];
  if(wishVotes>0)reasons.push('許願票 '+wishVotes+' 票');
  if(textHits>0)reasons.push('報名備註點名 '+textHits+' 次');
  if(isBest)reasons.push(players+' 人最佳');
  else if(minP&&maxP)reasons.push(minP+'–'+maxP+' 人可玩');
  reasons.push('含教學約 '+totalMinutes+' 分（遊戲 '+playTime+(teachingOverhead?'＋教學 '+teachingOverhead:'')+' 分）');
  if(hasNewbie)reasons.push(hasTeacher?'有人可教學':'無教學者・規則較易上手');
  scored.push({
   name:displayName,
   englishName:clean(g?.name,120),
   playTime,teachingOverhead,totalMinutes,complexity,wishVotes,textHits,isBest,score,reasons,
  });
 }
 scored.sort((a,b)=>b.score-a.score||b.wishVotes-a.wishVotes||a.totalMinutes-b.totalMinutes||a.name.localeCompare(b.name,'zh-Hant'));
 const candidates=scored.slice(0,5);
 return {
  primary:candidates[0]||null,
  backup:candidates[1]||null,
  candidates,
  excluded,
 };
}
function importEvent(input){
 assert(input&&Array.isArray(input.rows)&&input.rows.length<=2000,'無效場次備份');
 const groups=new Map();
 const importedFee=eventFeeInput(input.fee);
 const rows=input.rows.map(r=>{
 assert(r&&['正取','候補','取消'].includes(r.status)&&typeof r.uid==='string'&&typeof r.name==='string','備份名單無效');
 const result={id:randomUUID(),uid:r.uid,name:clean(r.name,40),status:r.status,pref:clean(r.pref),wish:clean(r.wish,300),teachingRole:TEACHING_ROLES.has(clean(r.teachingRole,24))?clean(r.teachingRole,24):'',preferredTable:clean(r.preferredTable,64),at:clean(r.at),table:clean(r.table),attend:clean(r.attend),due:r.due??(r.status==='正取'?importedFee:0),paid:r.paid??0};
 if(typeof r.notionPlayerId==='string'&&/^[a-f0-9-]{36}$/.test(r.notionPlayerId))result.notionPlayerId=r.notionPlayerId;
 if(typeof r.groupId==='string'&&r.groupId){
 if(!groups.has(r.groupId))groups.set(r.groupId,randomUUID());
 result.groupId=groups.get(r.groupId);result.groupLeader=r.groupLeader===true;
 }
 assert([result.due,result.paid].every(n=>Number.isInteger(n)&&n>=0&&n<=100000),'備份金額無效');return result;
 });
 const seats=eventCapacity(input.capacity);
 const min=eventMinPlayers(input.minPlayers,seats);
 assert(rows.filter(r=>r.status==='正取').length<=seats,'備份正取超過場次名額');
 for(const groupId of groups.values()){
 const group=rows.filter(r=>r.groupId===groupId);
 assert(group.length<=6&&group.filter(r=>r.groupLeader).length===1&&new Set(group.filter(r=>r.status!=='取消').map(r=>r.status)).size<=1,'團體備份名單無效');
 }
 return {...timetable({...input,draft:true}),...eventDetails(input),capacity:seats,minPlayers:min,fee:importedFee,title:clean('還原｜'+input.title),id:randomUUID(),draft:true,rows,wishes:Array.isArray(input.wishes)?input.wishes.slice(0,30).map(w=>({id:randomUUID(),game:clean(w?.game,120),votes:Array.isArray(w?.votes)?w.votes.filter(v=>typeof v==='string'):[]})).filter(w=>w.game):[],reached:!!input.reached,published:!!input.published,done:!!input.done,closed:!!input.closed,address:clean(input.address),travel:clean(input.travel),arrivalContact:clean(input.arrivalContact),teachingStart:clean(input.teachingStart),gameNotes:clean(input.gameNotes,2000),log:[...(Array.isArray(input.log)?input.log.map(x=>clean(x)):[]),'自備份還原為獨立場次']};
}
function mutate(db,action,b,uid,admin,notifications=[]){
 const now=Date.now();db.events.forEach(e=>cutoff(e,now));
 if(!admin&&!['profile','join','registration','requestCancellation','requestCompanionChange','voteWish'].includes(action))fail('限主辦人操作',403);
 if(action==='invite'||action==='reissue'){
 const invite=key(),id=hash(invite),previous=db.members[b.uid];
 if(action==='reissue'){assert(previous?.active,'請選擇有效會員');previous.playerId??=randomUUID();db.members[id]=previous;delete db.members[b.uid];for(const e of db.events)for(const r of e.rows)if(r.uid===b.uid)r.uid=id}
 else{
 const notionPlayerId=clean(b.notionPlayerId,36).toLowerCase();
 if(notionPlayerId){
 assert(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(notionPlayerId),'請選擇有效玩家');
 assert(!Object.values(db.members).some(member=>member.notionPlayerId===notionPlayerId),'此玩家已有專屬邀請');
 }
 db.members[id]={name:clean(b.name,40)||'受邀玩家',active:true,playerId:randomUUID(),...(notionPlayerId?{notionPlayerId}:{})};
 if(notionPlayerId)attachReservedRows(db,id,notionPlayerId);
 }
 return {invite,recipient:db.members[id].name};
 }
 if(action==='restore'){const copy=importEvent(b.source);db.events.unshift(copy);return {selected:copy.id}}
 if(action==='syncNotion')return;
 if(action==='linkPlayer'){
 const member=db.members[b.uid];
 assert(member&&typeof b.notionPlayerId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.notionPlayerId),'請選擇有效玩家');
 assert(!Object.values(db.members).some(other=>other!==member&&other.notionPlayerId===b.notionPlayerId),'此玩家已綁定另一個邀請身分');
 member.playerId??=randomUUID();
 member.notionPlayerId=b.notionPlayerId.toLowerCase();
 attachReservedRows(db,b.uid,member.notionPlayerId);
 return;
 }
 if(action==='deleteInvite'||action==='restoreInvite'){
 const member=db.members[b.uid];assert(member,'找不到邀請');
 if(action==='deleteInvite'){
 member.deletedAt??=new Date().toISOString();
 member.active=false;
 }else{
 assert(member.deletedAt,'邀請尚未刪除');
 const invite=key(),id=hash(invite);
 member.playerId??=randomUUID();delete member.deletedAt;member.active=true;
 db.members[id]=member;delete db.members[b.uid];
 for(const event of db.events)for(const row of event.rows)if(row.uid===b.uid)row.uid=id;
 return {invite,recipient:member.name};
 }
 return;
 }
 if(action==='member'){assert(db.members[b.uid]&&!db.members[b.uid].deletedAt,'找不到可操作的會員');db.members[b.uid].active=!!b.active;return}
 if(action==='catalog'){const games=[...new Set(String(b.games||'').split(/\r?\n/).map(x=>clean(x,120)).filter(Boolean))];assert(games.length<=2000,'清單上限 2000 款');db.catalog=games;return}
 if(action==='profile'){Object.assign(db.members[uid],{name:clean(b.name,40)||'玩家',contact:clean(b.contact),experience:clean(b.experience),pref:preferences(b),note:clean(b.note)});return}
 if(action==='create'){
 const seats=eventCapacity(b.capacity);
 const min=eventMinPlayers(b.minPlayers,seats);
 const amount=eventFeeInput(b.fee);
 let e={...timetable(b),...eventDetails(b),capacity:seats,minPlayers:min,fee:amount,id:randomUUID(),draft:!!b.draft,rows:[],wishes:[],log:[]};
 if(b.roster!==undefined){
 assert(e.draft&&Array.isArray(b.roster),'只能預填草稿名單');
 const ids=new Set(),at=new Date().toISOString();
 for(const attendee of b.roster){
 const name=clean(attendee.name,40),notionPlayerId=clean(attendee.notionPlayerId,36);
 const companions=attendee.companions??[];
 assert(name&&/^[a-f0-9-]{36}$/.test(notionPlayerId)&&!ids.has(notionPlayerId)&&Array.isArray(companions)&&companions.length<=5,'預填名單無效');
 ids.add(notionPlayerId);
 const uid=Object.keys(db.members).find(key=>db.members[key].notionPlayerId===notionPlayerId)||randomUUID();
 const groupId=companions.length?randomUUID():null;
 const names=[name,...companions.map(value=>clean(value,40))];
 assert(names.every(Boolean)&&e.rows.length+names.length<=seats,'預填名單超過場次名額');
 e.rows.push(...names.map((player,index)=>({id:randomUUID(),uid:index===0?uid:randomUUID(),name:player,pref:'',wish:'',teachingRole:'',preferredTable:'',status:'正取',at,paid:0,...(index===0?{notionPlayerId}:{}),...(groupId?{groupId,groupLeader:index===0}:{})})));
 }
 e.reached=e.rows.length>=minPlayers(e);
 }
 db.events.unshift(e);return {selected:e.id}
 }
 const e=db.events.find(v=>v.id===b.event);assert(e,'找不到場次');
 if(action==='edit'){
 const fields=timetable(b);
 const details=eventDetails(b,e.tables||[]);
 const assignments=details.tables?positive(e).map(row=>[row,assignedTable(e,row)]):[];
 if(details.tables&&b.tableRosters===undefined){
  for(const table of e.tables||[]){
   const assigned=assignments.filter(([,current])=>current?.id===table.id).length;
   const next=details.tables.find(candidate=>candidate.id===table.id);
   assert(!assigned||(next&&next.capacity>=assigned),'請先移出多餘玩家，再縮減或移除「'+table.name+'」');
  }
 }
 const seats=eventCapacity(b.capacity??capacity(e));
 const min=eventMinPlayers(b.minPlayers??e.minPlayers,seats);
 assert(positive(e).length<=seats&&waiting(e).every(row=>party(e,row).length<=seats),'名額不可少於已正取人數或既有候補團體');
 if(e.deadline!==fields.deadline)delete e.cutoff;
 if(e.start!==fields.start||(!b.tableSchedule&&e.end!==fields.end)||e.area!==fields.area||b.draft){
 delete e.confirmed;delete e.published;
 }
 for(const [row,previous] of assignments){
  if(!previous||b.tableRosters!==undefined)continue;
  const next=details.tables.find(table=>table.id===previous.id);
  if(next.name!==previous.name||next.game!==previous.game){
   const previousLabel=previous.name+(previous.game?'｜'+previous.game:'');
   const nextLabel=next.name+(next.game?'｜'+next.game:'');
   row.table=row.table===previousLabel||row.table===previous.name
    ?nextLabel:next.name+row.table.trim().slice(previous.name.length);
  }
 }
 if(b.tableRosters!==undefined&&b.rosterRenames!==undefined){
  assert(Array.isArray(b.rosterRenames)&&b.rosterRenames.length<=20,'無效的玩家暱稱更新');
  for(const rename of b.rosterRenames){
   const [,table]=assignments.find(([row])=>row.id===rename?.row)||[];
   assert(table,'玩家桌次已更新，請重新讀取場次');
   mutate(db,'editTableRoster',{...rename,event:e.id,tableId:table.id,kind:'rename'},uid,admin,notifications);
  }
 }
 Object.assign(e,fields,details,{draft:!!b.draft,capacity:seats,minPlayers:min});
 if(b.tableRosters!==undefined){
  assert(!(e.closed||e.done)&&Array.isArray(b.tableRosters)&&details.tables?.length===b.tableRosters.length,'無法更新本場分桌');
  const active=positive(e), assigned=new Set();
  const snapshot=b.rosterSnapshot;
  if(!snapshot||Object.keys(snapshot).length!==active.length||active.some(row=>snapshot[row.id]!==String(row.table||''))){
   fail('正取名單或分桌已更新，請重新讀取場次',409);
  }
  for(const [index,roster] of b.tableRosters.entries()){
   const table=details.tables[index];
   assert(Array.isArray(roster?.players)&&Array.isArray(roster.names)&&roster.players.length+roster.names.length<=table.capacity,'本桌已滿，請調整桌次名額');
   for(const id of roster.players){
    const row=active.find(entry=>entry.id===id);
    assert(row&&!assigned.has(id),'玩家已重複分桌或不在正取名單');
    assigned.add(id);
    const previous=assignments.find(([entry])=>entry===row)?.[1];
    const priorLabel=previous?.name+(previous?.game?'｜'+previous.game:'');
    const suffix=previous?.id===table.id&&row.table!==priorLabel&&row.table!==previous.name?row.table.trim().slice(previous.name.length):'';
    row.table=suffix?table.name+suffix:table.name+(table.game?'｜'+table.game:'');
   }
  }
  for(const [row,previous] of assignments)if(previous&&!assigned.has(row.id))row.table='';
  for(const [index,roster] of b.tableRosters.entries()){
   for(const name of roster.names)mutate(db,'editTableRoster',{event:e.id,tableId:details.tables[index].id,kind:'add',name},uid,admin,notifications);
  }
 }
 e.log.push('活動資料已更新');return
 }
 if(action==='setLineup'){
 assert(!(e.closed||e.done),'本場已關閉');
 const featuredGame=clean(b.featuredGame,120);
 assert(featuredGame,'請先選擇主選遊戲');
 const backupGame=clean(b.backupGame,120);
 e.featuredGame=featuredGame;
 e.backupGame=backupGame;
 if(Object.hasOwn(b,'teachingMinutes')){
  const minutes=Number(b.teachingMinutes||0);
  assert(Number.isInteger(minutes)&&minutes>=0&&minutes<=1440,'預估時間須為 0 至 1440 分鐘');
  e.teachingMinutes=minutes;
 }
 if(Object.hasOwn(b,'teachingMode'))e.teachingMode=clean(b.teachingMode,120);
 if(b.syncTable){
  const tableId=clean(b.tableId,64);
  const tableCap=Math.min(10,Math.max(1,Number(b.tableCapacity)||4));
  e.tables??=[];
  const target=tableId?e.tables.find(t=>t.id===tableId):e.tables[0];
  if(target){target.game=featuredGame}
  else{e.tables.push({id:randomUUID(),name:clean(b.tableName,40)||'A桌',game:featuredGame,capacity:tableCap})}
 }
 e.log.push(e.published?'主辦人已更新定桌草稿':'主辦人已定桌：主選 '+featuredGame+(backupGame?'／備案 '+backupGame:''));
 return;
 }
 assert(!(e.closed||e.done)||action==='account','本場已關閉');
 const active=positive(e),wait=waiting(e),row=e.rows.find(r=>r.id===b.row);
 if(action==='editTableRoster'){
  const table=(e.tables||[]).find(entry=>entry.id===b.tableId);
  assert(table,'找不到本桌，請更新名單後再操作');
  assert(['add','rename','replace','remove'].includes(b.kind),'無效的名單操作');
  const occupants=active.filter(entry=>assignedTable(e,entry)?.id===table.id);
  if(b.kind!=='add'){
   assert(occupants.includes(row),'這位玩家已離開本桌，請更新名單');
   assert(row.name===b.previousName,'玩家名稱已更新，請重新讀取名單');
  }
  if(b.kind==='remove'){row.table='';return}
  const name=clean(b.name,40);
  if(b.kind==='rename'){
   assert(typeof b.name==='string'&&b.name.trim().length<=40&&name,'請輸入 1 至 40 字的暱稱');
   assert(!row.groupId||!party(e,row).some(member=>member!==row&&member.name.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()),'同團暱稱不可重複');
   row.name=name;
   return;
  }
  if(b.kind==='add')assert(occupants.length<table.capacity,'本桌已滿');
  let incoming;
  if(b.playerId){
   assert(!name,'請選擇已報名玩家或輸入新暱稱，擇一即可');
   incoming=active.find(entry=>entry.id===b.playerId);
   assert(incoming&&incoming!==row&&!clean(incoming.table),'這位玩家已分桌或不在正取名單');
  }else{
   assert(typeof b.name==='string'&&b.name.trim().length<=40&&name,'請選擇未分桌玩家，或輸入新玩家暱稱');
   assert(active.length<capacity(e),'本場已滿，請選擇已報名的未分桌玩家');
   assert(!wait.length,'有玩家正在候補，請先依順序遞補');
   assert(!active.some(entry=>entry.name.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()),'已有同名正取玩家，請選擇名單中的玩家');
   incoming={id:randomUUID(),uid:randomUUID(),name,status:'正取',pref:'',wish:'',at:new Date().toISOString(),paid:0};
   e.rows.push(incoming);
  }
  incoming.table=table.name+(table.game?'｜'+table.game:'');
  if(b.kind==='replace')row.table='';
  if(positive(e).length>=minPlayers(e))e.reached=true;
  return;
 }
 if(action==='voteWish'){
 assert(!e.draft,'草稿場次不可許願');
 const voter=uid||(admin?'__admin__':'');
 assert(voter,'找不到投票身分');
 e.wishes??=[];
 let target=b.wishId?e.wishes.find(w=>w.id===b.wishId):null;
 if(!target){
  const game=clean(b.game,120);
  assert(game,'請輸入遊戲名稱');
  const norm=game.normalize('NFKC').toLowerCase();
  target=e.wishes.find(w=>w.game.normalize('NFKC').toLowerCase()===norm);
  if(!target){
   assert(e.wishes.length<30,'本場許願上限為 30 款遊戲');
   target={id:randomUUID(),game,votes:[]};
   e.wishes.push(target);
  }
 }
 target.votes??=[];
 const idx=target.votes.indexOf(voter);
 if(idx>=0){
  target.votes.splice(idx,1);
  if(target.votes.length===0)e.wishes=e.wishes.filter(w=>w!==target);
 }else{
  target.votes.push(voter);
 }
 return;
 }
 if(action==='removeWish'){
 assert(typeof b.wishId==='string'&&b.wishId,'請指定許願項目');
 e.wishes=(e.wishes||[]).filter(w=>w.id!==b.wishId);
 return;
 }
 if(action==='confirmEvent'){
 const required=minPlayers(e);
 assert(!e.draft&&active.length>=required,'至少 '+required+' 位正取才能確認成團');
 if(!e.confirmed){e.confirmed=true;e.log.push('主辦人已確認成團');notifications.push({type:'confirmEvent',eventId:e.id,title:e.title,at:new Date().toISOString()})}
 return;
 }
 if(['requestCompanionChange','resolveCompanionChange','editCompanion'].includes(action)){
 const leader=row?.groupId?e.rows.find(entry=>entry.groupId===row.groupId&&entry.groupLeader):null;
 assert((!e.draft||action!=='requestCompanionChange')&&leader&&row!==leader&&row.status===leader.status&&row.status!=='取消'&&!leader.cancellationRequestedAt,'找不到可變更的同行者');
 const validateName=value=>{
 const name=clean(value,40);
 assert(typeof value==='string'&&value.trim().length<=40&&name,'請填寫有效的替補暱稱');
 assert(!party(e,leader).some(member=>member!==row&&member.name.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()),'同團暱稱不可重複');
 return name;
 };
 const applyChange=change=>{
 if(change.kind==='remove'){row.status='取消';row.cancelledAt=new Date().toISOString();row.due=0}
 else{
 const name=validateName(change.name);
 assert(row.paid===0&&!row.attend,'已有收款或出席紀錄，請先處理再換人');
 row.name=name;
 }
 };
 if(action!=='resolveCompanionChange'){
 if(action==='requestCompanionChange'&&leader.uid!==uid&&!admin)fail('限該團主揪操作',403);
 assert(!row.changeRequest&&['remove','replace'].includes(b.kind),'已有待處理申請或操作無效');
 const change={kind:b.kind,...(b.kind==='replace'?{name:validateName(b.name)}:{})};
 if(action==='editCompanion'){
 applyChange(change);
 delete row.changeResult;
 return;
 }
 row.changeRequest=change;
 delete row.changeResult;
 }else{
 assert(row.changeRequest&&['approve','reject'].includes(b.decision),'找不到待處理申請');
 if(b.decision==='approve')applyChange(row.changeRequest);
 delete row.changeRequest;
 row.changeResult=b.decision;
 }
 return;
 }
 if(action==='join'||action==='guest'){
 assert(!e.draft&&now<time(e.deadline),'報名已截止');
 const who=action==='join'?uid:randomUUID();assert(!e.rows.some(r=>r.uid===who&&r.status!=='取消'),'你已報名');
 const name=action==='join'?db.members[uid]?.name:clean(b.name,40);assert(name,'請填寫暱稱');
 const supplied=action==='join'?b.companions:undefined;
 assert(supplied===undefined||(Array.isArray(supplied)&&supplied.length<=5&&supplied.every(value=>typeof value==='string'&&value.trim()&&value.trim().length<=40)),'最多可填五位同行者，每個暱稱須為 1 至 40 字');
 const names=[name,...(supplied||[]).map(value=>clean(value,40))];
 assert(names.length<=capacity(e),'團體人數超過本場名額');
 assert(new Set(names.map(value=>value.normalize('NFKC').toLowerCase())).size===names.length,'同團暱稱不可重複');
 const role=parseTeachingRole(b.teachingRole);
 const preferredTable=clean(b.preferredTable,64);
 if(preferredTable){assert((e.tables||[]).some(t=>t.id===preferredTable),'找不到指定的桌次')}
 const groupId=names.length>1?randomUUID():null;
 const common={pref:preferences(b),wish:clean(b.wish,300),teachingRole:role,preferredTable,status:active.length+names.length<=capacity(e)&&!wait.length?'正取':'候補',at:new Date().toISOString(),paid:0};
 e.rows.push(...names.map((member,index)=>({id:randomUUID(),uid:index===0?who:randomUUID(),name:member,...common,...(groupId?{groupId,groupLeader:index===0}:{})})));
 }else if(action==='registration'||action==='requestCancellation'){
 const r=e.rows.findLast(r=>r.uid===uid&&r.status!=='取消');assert(r&&!e.draft,'無可修改的報名');
 if(action==='requestCancellation')r.cancellationRequestedAt??=new Date().toISOString();
 else{
  const pref=preferences(b),wish=clean(b.wish,300);
  const role=Object.hasOwn(b,'teachingRole')?parseTeachingRole(b.teachingRole):(r.teachingRole||'');
  const preferredTable=Object.hasOwn(b,'preferredTable')?clean(b.preferredTable,64):(r.preferredTable||'');
  if(preferredTable){assert((e.tables||[]).some(t=>t.id===preferredTable),'找不到指定的桌次')}
  for(const member of party(e,r)){member.pref=pref;member.wish=wish;member.teachingRole=role;member.preferredTable=preferredTable}
 }
 }
 else if(action==='cancel'){
 assert(row&&row.status!=='取消'&&(!row.groupId||row.groupLeader),'請由主揪的報名紀錄取消');
 for(const member of party(e,row)){member.status='取消';member.cancelledAt=new Date().toISOString();member.due=0;delete member.cancellationRequestedAt;delete member.changeRequest}
 notifications.push({type:'cancel',eventId:e.id,title:e.title,rowId:row.id,at:new Date().toISOString()});
 }
 else if(action==='promote'){
 assert(row&&row===wait[0]&&!row.cancellationRequestedAt,'請依候補順序遞補，先處理取消申請');
 const group=party(e,row);
 assert(active.length+group.length<=capacity(e),'空位不足，請等候整團可入席');
 assert(!group.some(member=>member.changeRequest),'請先處理同行變更申請');
 for(const member of group){member.status='正取';delete member.due}
 notifications.push({type:'promote',eventId:e.id,title:e.title,rowId:row.id,at:new Date().toISOString()});
 }
 else if(action==='publish'){if(b.useSavedTables!==true)assert(active.every(r=>clean(b.tables?.[r.id])),'請完成各席分桌');Object.assign(e,{published:true,address:clean(b.address),travel:clean(b.travel),gameNotes:clean(b.gameNotes,2000)});for(const field of ['arrivalContact','teachingStart'])if(Object.hasOwn(b,field))e[field]=clean(b[field]);if(b.useSavedTables!==true)for(const r of active)r.table=clean(b.tables[r.id]);e.log.push('集合地址與分桌已公布');notifications.push({type:'publish',eventId:e.id,title:e.title,at:new Date().toISOString()})}
 else if(action==='account'){assert(row,'找不到玩家');const due=Number(b.due),paid=Number(b.paid);assert([due,paid].every(n=>Number.isInteger(n)&&n>=0&&n<=100000),'金額無效');Object.assign(row,{due,paid,attend:clean(b.attend)})}
 else if(action==='stop'){e.closed=true;e.log.push('活動已停辦')}
 else if(action==='finish')e.done=true;
 else fail('未知操作');
 if(positive(e).length>=minPlayers(e))e.reached=true;
}
// Storage is injected so authorization can be exercised independently of Blob.
// Future LINE notifications can be wired through the optional `onNotify` callback.
export function clubHandler(path,storage,{records,defer,onNotify}={}){
 const {get,put}=storage;
 const load=async()=>{
 const loaded=await get(path,{access:'private',useCache:false,headers:{'accept-encoding':'identity'}});
 if(!loaded)fail('團務資料不存在，請聯絡管理者',503);
 return {db:JSON.parse(await new Response(loaded.stream).text()),etag:loaded.blob.etag.replace(/^W\//,'').replace(/-(gzip|br)(?="?$)/,'')};
 };
 const save=async({db,etag})=>{
 try{await put(path,JSON.stringify(db),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:etag,contentType:'application/json'});return true}
 catch(err){if(/precondition|etag|already exists|condition.*fail/i.test(err.name+' '+err.message))return false;throw err}
 };
 const sync=db=>{
 if(records&&defer&&Object.keys(db.notionPending??{}).length)
 defer((async()=>{
 const deadline=Date.now()+18000;
 while(Date.now()<deadline&&await flushNotionMeeting({load,save,records})==='progress'){}
 })().catch(error=>console.error('Meeting Notion sync deferred',error.message)));
 };
 const dispatchNotifications=items=>{
 if(!onNotify||!items.length)return;
 const run=async()=>{for(const item of items)await onNotify(item)};
 if(defer)defer(run().catch(error=>console.error('Meeting notification hook failed',error.message)));
 else void run().catch(error=>console.error('Meeting notification hook failed',error.message));
 };
 return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 try{
 const b=req.body||{},action=req.method==='GET'?'read':b.action;
 if(!['GET','POST'].includes(req.method))fail('方法不支援',405);
 if(req.method==='GET'){
  const isPublic=req.query?.public==='1'||(typeof req.url==='string'&&new URL(req.url,'http://localhost').searchParams.get('public')==='1');
  if(isPublic){
   const {db}=await load();
   db.events.forEach(e=>cutoff(e,Date.now()));
   return res.json(publicShowcase(db));
  }
 }
 if(req.method==='POST'&&req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)fail('來源無效',403);
 if(['rotate','recover'].includes(action))fail('主辦人金鑰功能已停用，請由桌遊清單管理員登入',410);
 const secret=process.env.MEETING_ADMIN_BRIDGE_SECRET;
 const supplied=req.headers['x-meeting-admin'];
 const admin=!!secret&&typeof supplied==='string'&&Buffer.byteLength(secret)===Buffer.byteLength(supplied)&&timingSafeEqual(Buffer.from(secret),Buffer.from(supplied));
 const token=action==='login'?b.key:(req.headers.cookie||'').match(/(?:^|; *)club=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!admin&&!validKey(token))fail('請輸入個人邀請碼',401);
 const uid=validKey(token)?hash(token):'',session=k=>res.setHeader('Set-Cookie','club='+k+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(k?2592000:0));
 for(let attempt=0;attempt<6;attempt++){
 const loaded=await load(),{db}=loaded;
 if(!admin&&!db.members[uid]?.active)fail('邀請碼無效或已停用',401);
 if(action==='logout'){session('');return res.json({ok:true})}
 if(action==='login'||action==='read'||action==='backup'){if(action==='backup'&&!admin)fail('限主辦人操作',403);db.events.forEach(e=>cutoff(e,Date.now()));if(action==='login')session(token);sync(db);
 return res.json(action==='backup'?{version:1,events:db.events,catalog:db.catalog||[],members:db.members}:project(db,admin,uid))}
 const rosterEvent=admin&&['edit','editTableRoster','setLineup','publish'].includes(action)
  ?db.events.find(event=>event.id===b.event):null;
 const publicationId=action==='publish'?clean(b.publicationId,64):'';
 if(rosterEvent){
  if(publicationId&&rosterEvent.lastPublication?.id===publicationId){
   if(rosterEvent.lastPublication.digest!==hash(JSON.stringify(b)))fail('發布內容已變更，請重新讀取場次',409);
   return res.json(project(db,admin,uid));
  }
  if(b.rosterVersion!==undefined&&b.rosterVersion!==(rosterEvent.rosterVersion??0)){
   fail('分桌已更新，請重新讀取場次',409);
  }
  if(rosterEvent.published&&action!=='publish')rosterEvent.publishedRoster??=publishedRoster(rosterEvent);
 }
 const before=records?new Map(db.events.map(event=>[event.id,structuredClone(event)])):null;
 const notifications=[];
 const extra=mutate(db,action,b,uid,admin,notifications);
 if(rosterEvent){
  rosterEvent.rosterVersion=(rosterEvent.rosterVersion??0)+1;
  if(action==='publish'||!rosterEvent.published){
   delete rosterEvent.publishedRoster;
   delete rosterEvent.lastPublication;
   if(publicationId)rosterEvent.lastPublication={id:publicationId,digest:hash(JSON.stringify(b))};
  }
 }
 if(before){
 for(const event of db.events)queueNotionEvent(db,event,action==='syncNotion'?undefined:before.get(event.id));
 if(action==='linkPlayer')queueLinkedPlayer(db,b.uid);
 }
 if(!await save(loaded)){
 if(attempt<5){await new Promise(resolve=>setTimeout(resolve,50*(attempt+1)+Math.random()*70));continue;}
 fail('名單剛更新，請重新整理後再操作',409);
 }
 sync(db);
 dispatchNotifications(notifications);
 return res.json({...project(db,admin,uid),...extra})
 }
 }catch(err){res.status(err.status||503).json({error:err.status?err.message:'資料服務暫時無法使用'})}
 };
}
