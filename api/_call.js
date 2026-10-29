// 1:1 voice / video calls (v29): WebRTC media is peer-to-peer (or relayed by TURN); only signaling goes through
// this API + KV, by short polling. Every action is authenticated (device key) and only the two participants of a
// call can read or write it. Keys:
//  call:<id> JSON (EX 2 h) · csdp:<id>:offer|answer (EX 10 m) · cice:<id>:<uid> ICE candidates for <uid> (EX 10 m)
//  ring:<uid> -> incoming call id (EX 45 s) · cbusy:<uid> -> call id (EX 30 s, refreshed while polling)
//  clog:<uid> last 50 calls · cdone:<id> one-time guard for the call log / chat message · turnc cached TURN creds
import {randomBytes} from 'node:crypto';import {run,one} from './chatstore.js';import {J} from './_chatx.js';
const CALLID=/^c[A-Za-z0-9_-]{16}$/;const UID=/^[a-z0-9]{8,32}$/;export const RING_S=40;
const FINAL=new Set(['ended','missed','declined','busy']);
const URLRE=/^(stun|turns?):[A-Za-z0-9.\-:?=&%[\]_]{3,200}$/;
// ICE servers: Google STUN always; TURN from env (Cloudflare Realtime TURN, metered.ca, or any static TURN).
function cleanServers(list){const out=[];for(const s of Array.isArray(list)?list:[list]){if(!s)continue;const urls=(Array.isArray(s.urls)?s.urls:[s.urls||s.url]).filter(u=>typeof u==='string'&&URLRE.test(u)&&!/:53(\?|$)/.test(u));
 if(!urls.length)continue;const o={urls};if(s.username!=null||s.credential!=null){if(typeof s.username!=='string'||typeof s.credential!=='string'||s.username.length>512||s.credential.length>512)continue;o.username=s.username;o.credential=s.credential}out.push(o)}return out}
async function fetchJ(url,opt){const ac=new AbortController();const t=setTimeout(()=>ac.abort(),4000);try{const r=await fetch(url,{...opt,signal:ac.signal,redirect:'error'});if(!r.ok)return null;return J((await r.text()).slice(0,20000))}catch(e){return null}finally{clearTimeout(t)}}
export function turnMode(){const e=process.env;return e.CF_TURN_KEY_ID&&e.CF_TURN_API_TOKEN?'cloudflare':e.METERED_DOMAIN&&e.METERED_API_KEY?'metered':e.TURN_URLS&&e.TURN_USERNAME&&e.TURN_CREDENTIAL?'static':null}
export async function iceServers(){const stun=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}];const mode=turnMode();const e=process.env;if(!mode)return {iceServers:stun,turn:false};
 if(mode==='static')return {iceServers:[...stun,...cleanServers({urls:e.TURN_URLS.split(',').map(s=>s.trim()),username:e.TURN_USERNAME,credential:e.TURN_CREDENTIAL})],turn:true};
 const c=J(await one('GET','turnc'));if(c?.m===mode&&Array.isArray(c.s)&&c.s.length)return {iceServers:[...stun,...c.s],turn:true};
 let s=[];
 if(mode==='cloudflare'){const id=encodeURIComponent(e.CF_TURN_KEY_ID);const opt={method:'POST',headers:{Authorization:'Bearer '+e.CF_TURN_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({ttl:21600})};
  const j=await fetchJ(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`,opt)||await fetchJ(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate`,opt);s=cleanServers(j?.iceServers)}
 else{const dom=String(e.METERED_DOMAIN).replace(/^https?:\/\//,'').replace(/\/.*$/,'');if(/^[a-z0-9-]+\.metered\.live$/i.test(dom))s=cleanServers(await fetchJ(`https://${dom}/api/v1/turn/credentials?apiKey=${encodeURIComponent(e.METERED_API_KEY)}`))}
 s=s.filter(x=>x.username);if(s.length)await one('SET','turnc',JSON.stringify({m:mode,s}),'EX',3600); // creds live 6 h; re-used for 1 h
 return {iceServers:[...stun,...s],turn:s.length>0}}
export function makeCall({err,limit,getUser,blocked,dmCall}){
 const view=(c,me)=>{const out=c.from===me.uid;return {id:c.id,st:c.st,video:!!c.video,dir:out?'out':'in',ts:c.ts,ans:c.ans||null,end:c.end||null,dur:c.dur||0,peer:out?{uid:c.to,name:c.toName,av:c.toAv||null}:{uid:c.from,name:c.fromName,av:c.fromAv||null}}};
 const callOf=async(me,id)=>{id=String(id||'');if(!CALLID.test(id))throw err(400,'bad call');const c=J(await one('GET','call:'+id));if(!c)throw err(404,'Call ended');if(c.from!==me.uid&&c.to!==me.uid)throw err(403,'Not your call');return c};
 const sdpOk=s=>{if(typeof s!=='string'||s.length<20||s.length>40000||!s.startsWith('v=0'))throw err(400,'bad sdp');return s};
 const candOk=x=>{if(typeof x!=='string'||x.length>1200)throw err(400,'bad candidate');const o=J(x);if(!o||typeof o!=='object'||typeof o.candidate!=='string'||o.candidate.length>900||(o.candidate&&!o.candidate.startsWith('candidate:')))throw err(400,'bad candidate');
  const r={candidate:o.candidate};if(o.sdpMid!=null){if(typeof o.sdpMid!=='string'||o.sdpMid.length>32)throw err(400,'bad candidate');r.sdpMid=o.sdpMid}if(o.sdpMLineIndex!=null){const n=+o.sdpMLineIndex;if(!Number.isInteger(n)||n<0||n>16)throw err(400,'bad candidate');r.sdpMLineIndex=n}
  if(o.usernameFragment!=null&&typeof o.usernameFragment==='string'&&o.usernameFragment.length<=64)r.usernameFragment=o.usernameFragment;return JSON.stringify(r)};
 // Finish once: final state, free both parties, one chat message + call-log entry per call.
 async function finish(c,st){const now=Date.now();c.st=st;c.end=now;c.dur=st==='ended'&&c.ans?Math.round((now-c.ans)/1000):0;
  const [bf,bt]=await run([['GET','cbusy:'+c.from],['GET','cbusy:'+c.to]]);const cmds=[['SET','call:'+c.id,JSON.stringify(c),'EX',900],['DEL','csdp:'+c.id+':offer','csdp:'+c.id+':answer']];
  if(bf===c.id)cmds.push(['DEL','cbusy:'+c.from]);if(bt===c.id)cmds.push(['DEL','cbusy:'+c.to]);if((await one('GET','ring:'+c.to))===c.id)cmds.push(['DEL','ring:'+c.to]);await run(cmds);
  if(await one('SET','cdone:'+c.id,'1','NX','EX',7200)){const e={id:c.id,video:!!c.video,st,dur:c.dur,ts:c.ts};
   await run([['LPUSH','clog:'+c.from,JSON.stringify({...e,dir:'out',peer:c.to,name:c.toName,av:c.toAv||null})],['LTRIM','clog:'+c.from,0,49],['LPUSH','clog:'+c.to,JSON.stringify({...e,dir:'in',peer:c.from,name:c.fromName,av:c.fromAv||null})],['LTRIM','clog:'+c.to,0,49]]);
   await dmCall(c).catch(()=>{})}
  return c}
 async function start(me,b,ip){const p=String(b.peer||'');if(!UID.test(p)||p===me.uid)throw err(400,'bad member');const u=await getUser(p);if(!u||u.st!=='ok'||await one('GET','ban:'+p))throw err(404,'Member not found');
  const bl=await blocked(me.uid,p);if(bl.iBlocked)throw err(403,'Unblock this member to call them');if(bl.theyBlocked)throw err(403,'You can’t call this member');
  if(await limit('rlcs:'+me.uid,12,600)||await limit('rlcsip:'+ip,40,600))throw err(429,'Too many calls — try again in a few minutes');
  const sdp=sdpOk(b.sdp);const id='c'+randomBytes(12).toString('base64url');
  const c={id,from:me.uid,fromName:me.name,fromAv:me.av||null,to:p,toName:u.name,toAv:u.av||null,video:b.video==='1',st:'ring',ts:Date.now()};
  const [pb,pr,mb]=await run([['GET','cbusy:'+p],['GET','ring:'+p],['GET','cbusy:'+me.uid]]);
  if(mb&&mb!==id){const old=J(await one('GET','call:'+mb));if(old&&!FINAL.has(old.st))await finish(old,old.st==='live'?'ended':'missed')}
  if(pb||pr){await one('SET','call:'+id,JSON.stringify(c),'EX',900);await finish(c,'busy');return {call:view(c,me)}}
  await run([['SET','call:'+id,JSON.stringify(c),'EX',7200],['SET','csdp:'+id+':offer',sdp,'EX',600],['SET','ring:'+p,id,'EX',RING_S+5],['SET','cbusy:'+me.uid,id,'EX',30]]);
  return {call:view(c,me)}}
 async function poll(me,b){if(await limit('rlcp:'+me.uid,240,60))throw err(429,'Slow down');let c=await callOf(me,b.id);
  if(c.st==='ring'&&Date.now()-c.ts>RING_S*1000)c=await finish(c,'missed');
  const out=c.from===me.uid;const cmds=[['LPOP','cice:'+c.id+':'+me.uid,'60']];const want=out?(c.st==='live'?'answer':null):(c.st==='ring'||c.st==='live'?'offer':null);
  if(want)cmds.push(['GET','csdp:'+c.id+':'+want]);if(!FINAL.has(c.st))cmds.push(['SET','cbusy:'+me.uid,c.id,'EX',30]);
  const r=await run(cmds);return {call:view(c,me),cands:(r[0]||[]).map(J).filter(Boolean),sdp:want?r[1]||null:null}}
 async function answer(me,b){const c=await callOf(me,b.id);if(c.to!==me.uid)throw err(403,'Not your call');if(c.st!=='ring')throw err(400,c.st==='live'?'Call already answered':'This call has ended');
  const bl=await blocked(me.uid,c.from);if(bl.iBlocked||bl.theyBlocked)throw err(403,'You can’t join this call');const sdp=sdpOk(b.sdp);
  c.st='live';c.ans=Date.now();await run([['SET','call:'+c.id,JSON.stringify(c),'EX',7200],['SET','csdp:'+c.id+':answer',sdp,'EX',600],['DEL','ring:'+me.uid],['SET','cbusy:'+me.uid,c.id,'EX',30]]);return {call:view(c,me)}}
 async function cand(me,b){if(await limit('rlci:'+me.uid,240,60))throw err(429,'Slow down');const c=await callOf(me,b.id);if(FINAL.has(c.st))return {ok:true};const x=candOk(b.cand);const to=c.from===me.uid?c.to:c.from;const k='cice:'+c.id+':'+to;
  await run([['RPUSH',k,x],['LTRIM',k,-80,-1],['EXPIRE',k,600]]);return {ok:true}}
 async function end(me,b){const c=await callOf(me,b.id);if(FINAL.has(c.st))return {call:view(c,me)};
  const st=c.st==='live'?'ended':c.to===me.uid&&b.why==='decline'?'declined':'missed';return {call:view(await finish(c,st),me)}}
 async function ring(me){if(await limit('rlcr:'+me.uid,60,60))return {ring:null};const id=await one('GET','ring:'+me.uid);if(!id)return {ring:null};const c=J(await one('GET','call:'+id));
  if(!c||c.to!==me.uid||c.st!=='ring'||Date.now()-c.ts>RING_S*1000)return {ring:null};return {ring:view(c,me)}}
 async function log(me){const l=await one('LRANGE','clog:'+me.uid,0,49);return {calls:l.map(J).filter(Boolean).map(({name,av,...c})=>({...c,peer:typeof c.peer==='string'?{uid:c.peer,name:String(name||'Member'),av:av||null}:c.peer}))}}
 return {start,poll,answer,cand,end,ring,log}}
