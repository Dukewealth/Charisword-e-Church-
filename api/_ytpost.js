// v34: optional "Connect YouTube" — members can mirror their live-chat messages to the YouTube live chat
// (liveChatMessages.insert as themselves, OAuth scope youtube.force-ssl). Hidden unless GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET are set. Refresh tokens are AES-256-GCM encrypted in KV (ytr:<uid>) and never sent to clients.
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {run,one} from './chatstore.js';
const CID=()=>process.env.GOOGLE_CLIENT_ID,SEC=()=>process.env.GOOGLE_CLIENT_SECRET;
export const ytPostEnabled=()=>!!(CID()&&SEC());
export const REDIRECT=()=>process.env.YT_REDIRECT_URI||'https://charisword-echurch.vercel.app/api/yt/callback';
const SCOPE='https://www.googleapis.com/auth/youtube.force-ssl';
const INS_BUDGET=()=>+process.env.YT_INSERT_BUDGET||9000; // units/day for the OAuth project (insert = 50 units)
const KEY=()=>createHash('sha256').update('cw-ytr:'+(process.env.YT_TOKEN_KEY||SEC()||'')).digest();
export function seal(s){const iv=randomBytes(12);const c=createCipheriv('aes-256-gcm',KEY(),iv);const e=Buffer.concat([c.update(String(s),'utf8'),c.final()]);return [iv,c.getAuthTag(),e].map(b=>b.toString('base64url')).join('.')}
export function open_(s){try{const [iv,tag,e]=String(s).split('.').map(x=>Buffer.from(x,'base64url'));const d=createDecipheriv('aes-256-gcm',KEY(),iv);d.setAuthTag(tag);return Buffer.concat([d.update(e),d.final()]).toString('utf8')}catch{return null}}
export async function ytStatus(uid){if(!ytPostEnabled())return {enabled:false};const [r,n]=await run([['GET','ytr:'+uid],['GET','ytn:'+uid]]);return {enabled:true,connected:!!r,name:r?(n||'your YouTube channel'):null}}
export async function ytStart(uid){if(!ytPostEnabled())throw Object.assign(new Error('YouTube posting is not set up'),{code:503});
 const state=randomBytes(18).toString('base64url');await one('SET','yto:'+state,uid,'EX',600);
 const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');Object.entries({client_id:CID(),redirect_uri:REDIRECT(),response_type:'code',scope:SCOPE,access_type:'offline',prompt:'consent',include_granted_scopes:'true',state}).forEach(([k,v])=>u.searchParams.set(k,v));return {url:u.toString()}}
async function token(params){const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:CID(),client_secret:SEC(),...params}),signal:AbortSignal.timeout(8000)});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'token '+r.status),{gerr:j.error});return j}
// GET /api/yt/callback?code&state  ->  302 back into the app (?ytc=ok|denied|error). No inline script (CSP).
export async function ytCallback(req,res){const q=req.query||{};const back=s=>{res.statusCode=302;res.setHeader('Location','/?ytc='+s);res.setHeader('Cache-Control','no-store');res.end()};
 try{if(!ytPostEnabled())return back('off');const state=String(q.state||'');if(!/^[\w-]{20,40}$/.test(state))return back('error');const uid=await one('GET','yto:'+state);await one('DEL','yto:'+state);if(!uid)return back('expired');
  if(q.error||!q.code)return back('denied');const t=await token({code:String(q.code),grant_type:'authorization_code',redirect_uri:REDIRECT()});if(!t.refresh_token)return back('error');
  let name=null;try{const r=await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',{headers:{Authorization:'Bearer '+t.access_token},signal:AbortSignal.timeout(6000)});const j=await r.json();name=String(j.items?.[0]?.snippet?.title||'').slice(0,60)||null}catch{}
  if(!name)return back('nochannel');
  await run([['SET','ytr:'+uid,seal(t.refresh_token)],['SET','yta:'+uid,seal(t.access_token),'EX',Math.max(60,(+t.expires_in||3600)-300)],['SET','ytn:'+uid,name]]);return back('ok')}catch(e){return back('error')}}
export async function ytDisconnect(uid){const r=await one('GET','ytr:'+uid);if(r){const t=open_(r);if(t)fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(t),{method:'POST',signal:AbortSignal.timeout(5000)}).catch(()=>{})}await run([['DEL','ytr:'+uid,'yta:'+uid,'ytn:'+uid]]);return {enabled:ytPostEnabled(),connected:false}}
async function access(uid){const c=await one('GET','yta:'+uid);const a=c&&open_(c);if(a)return a;const r=await one('GET','ytr:'+uid);const rt=r&&open_(r);if(!rt)return null;
 try{const t=await token({refresh_token:rt,grant_type:'refresh_token'});await one('SET','yta:'+uid,seal(t.access_token),'EX',Math.max(60,(+t.expires_in||3600)-300));return t.access_token}
 catch(e){if(e.gerr==='invalid_grant')await run([['DEL','ytr:'+uid,'yta:'+uid,'ytn:'+uid]]);return null}}
// Mirror one message. Returns 'ok' | 'quota' | 'off' | 'error' (never throws: the in-app message is already saved).
export async function ytMirror(uid,videoId,text){try{if(!ytPostEnabled()||!/^[\w-]{11}$/.test(videoId))return 'off';if(!(await one('GET','ytr:'+uid)))return 'off';
 if(await one('GET','ytins:quota'))return 'quota';const day='ytqi:'+new Date().toISOString().slice(0,10);const used=+(await one('GET',day)||0);if(used+51>INS_BUDGET())return 'quota';
 if(await one('GET','ytins:rl:'+uid))return 'slow';await one('SET','ytins:rl:'+uid,'1','EX',3);
 const at=await access(uid);if(!at)return 'off';
 let lc=await one('GET','ytcid:'+videoId);if(!lc){const r=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${videoId}`,{headers:{Authorization:'Bearer '+at},signal:AbortSignal.timeout(6000)});await run([['INCRBY',day,1],['EXPIRE',day,172800]]);const j=await r.json().catch(()=>({}));lc=j.items?.[0]?.liveStreamingDetails?.activeLiveChatId;if(!lc)return 'error';await one('SET','ytcid:'+videoId,lc,'EX',21600)}
 const r=await fetch('https://www.googleapis.com/youtube/v3/liveChat/messages?part=snippet',{method:'POST',headers:{Authorization:'Bearer '+at,'Content-Type':'application/json'},body:JSON.stringify({snippet:{liveChatId:lc,type:'textMessageEvent',textMessageDetails:{messageText:String(text).slice(0,200)}}}),signal:AbortSignal.timeout(7000)});
 await run([['INCRBY',day,50],['EXPIRE',day,172800]]);
 if(r.ok)return 'ok';const j=await r.json().catch(()=>({}));const why=j.error?.errors?.[0]?.reason||'';
 if(r.status===403&&/quota|rateLimit|dailyLimit/i.test(why)){await one('SET','ytins:quota','1','EX',3600);return 'quota'}if(r.status===401)await one('DEL','yta:'+uid);return 'error'}catch(e){return 'error'}}
