import {run,one,configured} from './chatstore.js';import {CHANNELS,put,newId,err,ADMIN,dayKey,pub,welcome,needApproval,promote,status} from './chatcore.js';import {dropImg} from './_chatx.js';import {dropVoice} from './_voice.js';
const IDS=new Set(CHANNELS.map(c=>c[0]));const UID=/^[a-z0-9]{8,32}$/;const MID=/^[\w]{6,20}$/;
const J=x=>{try{return JSON.parse(x)}catch(e){return null}};
export async function audit(who,action,detail){await run([['LPUSH','audit',JSON.stringify({ts:Date.now(),by:who.sub||'admin',action,detail})],['LTRIM','audit',0,499]])}
const bump=ch=>run([['INCR','c:'+ch+':v'],['INCR','gv']]);
async function users(){const all=await one('HGETALL','users');const pres=await one('HGETALL','pres');const p={};for(let i=0;i<pres.length;i+=2)p[pres[i]]=J(pres[i+1]);const out=[];
 for(let i=0;i<all.length;i+=2){const u=J(all[i+1])||{};const uid=all[i];const [mt,ban]=await run([['TTL','mute:'+uid],['GET','ban:'+uid]]);out.push({uid,name:u.name,av:u.av||null,st:u.st==='new'?'pending':(u.st||'ok'),req:u.req||null,joined:u.joined||u.ts,seen:p[uid]?.ts||u.ts,online:!!p[uid]&&Date.now()-p[uid].ts<45000,muted:mt>0?mt:0,banned:!!ban})}
 return out.sort((a,b)=>(b.seen||0)-(a.seen||0))}
async function joins(){return (await users()).filter(u=>u.st==='pending'&&!u.banned).sort((a,b)=>(a.req||a.joined||0)-(b.req||b.joined||0))}
async function reports(){return (await one('LRANGE','reports',0,199)).map(J).filter(Boolean)}
async function messages(){const out=[];for(const [ch] of CHANNELS){const k='c:'+ch;const ids=await one('LRANGE',k+':ids',-40,-1);if(!ids.length)continue;const raw=await one('HMGET',k+':m',...ids);const pins=new Set(await one('LRANGE','pin:'+ch,0,-1));
 for(const r of raw){const m=J(r);if(m&&!m.bot)out.push({...m,ch,pinned:pins.has(m.id),text:m.hidden?(m.orig||m.text):m.text})}}return out.sort((a,b)=>b.ts-a.ts).slice(0,150)}
async function stats(){const [all,today,pres,reps]=await run([['HGETALL','users'],['GET',dayKey()],['HGETALL','pres'],['LRANGE','reports',0,199]]);let on=0,np=0,nm=0;for(let i=0;i<pres.length;i+=2){const p=J(pres[i+1]);if(p&&Date.now()-p.ts<45000)on++}
 for(let i=0;i<all.length;i+=2){const u=J(all[i+1])||{};if(u.st==='pending'||u.st==='new')np++;else if(u.st!=='rejected')nm++}return {members:nm,online:on,today:+(today||0),pending:np,reports:reps.map(J).filter(r=>r&&r.open).length}}
async function approveAll(){const all=await one('HGETALL','users');let n=0;for(let i=0;i<all.length;i+=2){const u=J(all[i+1]);if(u&&(u.st==='pending'||u.st==='new')&&!await one('GET','ban:'+all[i])){await promote(all[i],u);n++}}return n}
async function setUser(uid,f){const r=await one('HGET','users',uid);if(!r)throw err(404,'member not found');const u={...J(r),...f};await one('HSET','users',uid,JSON.stringify(u));return u}
async function editMsg(ch,mid,f){const k='c:'+ch+':m';const r=await one('HGET',k,mid);if(!r)throw err(404,'message not found');const m=f(J(r));await one('HSET',k,mid,JSON.stringify(m));await bump(ch);return m}
export async function adminAction(who,a,b){if(!configured())throw err(503,'Chat store not configured');
 const uid=b.uid!=null?String(b.uid):null,ch=b.ch!=null?String(b.ch):null,mid=b.id!=null?String(b.id):null;
 if(uid&&!UID.test(uid))throw err(400,'bad uid');if(ch&&!IDS.has(ch))throw err(400,'bad channel');if(mid&&!MID.test(mid))throw err(400,'bad id');
 switch(a){
 case 'overview':return {stats:await stats(),joins:await joins(),settings:{requireApproval:await needApproval()}};
 // Free pass: 'Require approval' is OFF by default. Turning it off approves everyone still waiting.
 case 'setapproval':{const on=b.on===true||b.on==='1';await one('SET','cfg:approval',on?'1':'0');let n=0;if(!on){n=await approveAll()}await audit(who,on?'require approval':'free pass',{approved:n||null});return {ok:true,requireApproval:on,approved:n}}
 case 'approveall':{const n=await approveAll();await audit(who,'approve all',{approved:n});return {ok:true,approved:n}}
 case 'statuses':return {statuses:(await status.groups(null,{admin:true})).flatMap(g=>g.items).sort((a,b)=>b.ts-a.ts).slice(0,200)};
 case 'stdel':{const s=await status.adminDel(String(b.sid||''));await audit(who,'remove status',{uid:s.uid,name:s.name,text:String(s.text||'').slice(0,80)||null});return {ok:true}}
 case 'reports':return {reports:await reports()};
 case 'members':return {members:await users()};
 case 'messages':return {messages:await messages()};
 case 'audit':return {audit:(await one('LRANGE','audit',0,99)).map(J).filter(Boolean)};
 case 'approve':{const r=J(await one('HGET','users',uid));if(!r)throw err(404,'member not found');const was=r.st;await setUser(uid,{st:'ok',ok:Date.now()});if(was!=='ok')await welcome(r.name);await audit(who,'approve',{uid,name:r.name});return {ok:true}}
 case 'reject':{const r=J(await one('HGET','users',uid));if(!r)throw err(404,'member not found');await setUser(uid,{st:'rejected',rej:Date.now()});await one('HDEL','pres',uid);await audit(who,'reject',{uid,name:r.name});return {ok:true}}
 case 'resolve':{const rid=String(b.rid||'');if(!MID.test(rid))throw err(400,'bad report');const all=await one('LRANGE','reports',0,499);const i=all.findIndex(x=>J(x)?.id===rid);if(i<0)throw err(404,'report not found');const r=J(all[i]);r.open=false;r.done=Date.now();await one('LSET','reports',i,JSON.stringify(r));await audit(who,'resolve report',{rid,peer:r.peerName});return {ok:true}}
 case 'mute':{const mins=Math.round(+b.mins);if(!(mins>=1&&mins<=43200))throw err(400,'bad duration');await one('SET','mute:'+uid,'1','EX',mins*60);await audit(who,'mute',{uid,mins});return {ok:true}}
 case 'unmute':await one('DEL','mute:'+uid);await audit(who,'unmute',{uid});return {ok:true};
 case 'ban':await run([['SET','ban:'+uid,'1'],['HDEL','pres',uid]]);await audit(who,'ban',{uid});return {ok:true};
 case 'unban':await one('DEL','ban:'+uid);await audit(who,'unban',{uid});return {ok:true};
 case 'remove':await run([['HDEL','users',uid],['HDEL','pres',uid],['DEL','mute:'+uid]]);await audit(who,'remove',{uid});return {ok:true};
 case 'delete':{const old=J(await one('HGET','c:'+ch+':m',mid));await editMsg(ch,mid,m=>({...m,hidden:true,why:'removed by a moderator',orig:m.orig??m.text,text:'',del:true,img:null,au:null}));await dropImg(old);await dropVoice(old)}await run([['LREM','pin:'+ch,0,mid]]).catch(()=>{});await audit(who,'delete',{ch,id:mid});return {ok:true};
 case 'restore':await editMsg(ch,mid,m=>{const {why,del,flag,hidden,orig,...o}=m;return {...o,text:orig??m.text}});await audit(who,'restore',{ch,id:mid});return {ok:true}; // eslint-disable-line no-unused-vars
 case 'pin':{const n=await one('LLEN','pin:'+ch);if(n>=5)throw err(400,'Max 5 pins per channel');await run([['LREM','pin:'+ch,0,mid],['RPUSH','pin:'+ch,mid]]);await bump(ch);await audit(who,'pin',{ch,id:mid});return {ok:true}}
 case 'unpin':await run([['LREM','pin:'+ch,0,mid]]);await bump(ch);await audit(who,'unpin',{ch,id:mid});return {ok:true};
 case 'announce':{if(typeof b.text!=='string')throw err(400,'bad text');const t=b.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,'').trim();if(!t||t.length>2000)throw err(400,'Announcement must be 1–2000 characters'); // eslint-disable-line no-control-regex
   const m=await put('announcements',{id:newId(),...ADMIN,text:t,ts:Date.now(),r:{}});await audit(who,'announce',{id:m.id,text:t.slice(0,120)});return {ok:true,message:pub(m)}}
 default:throw err(400,'unknown action')}}
