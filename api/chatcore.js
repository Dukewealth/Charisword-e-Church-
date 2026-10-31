import {checkName} from '../src/name.js';import {createHash,timingSafeEqual} from 'node:crypto';import {makeDm} from './_dm.js';import {J,readImg,storeImg,dropImg,replyOf,canEdit,canDelete,gone,toggleReact,searchKey,ytPreview,CID} from './_chatx.js';import {makeStatus} from './_status.js';import {readVoice,storeVoice,dropVoice} from './_voice.js';import {makeCall,iceServers,turnMode} from './_call.js';
import {run,one,configured,kind} from './chatstore.js';import {fetchChannel,CATS} from './channelcore.js';import {fetchLive} from './livecore.js';import {ytPostEnabled,ytStatus,ytStart,ytDisconnect,ytMirror} from './_ytpost.js';import {votes,vote,comments,comment,uncomment} from './_engage.js';import {ytChat} from './_ytchat.js';
import {channels,READONLY,archived} from './_channels.js';
// v29: channel list lives in _channels.js (env-overridable). Archived channels keep their KV data but are hidden + closed.
export const CHANNELS=channels();
const RO=READONLY;const IDS=new Set(CHANNELS.map(c=>c[0]));const ARCH=new Set(archived());
// Live-stream chat rooms: 'live-<YouTube videoId>' — same storage, moderation and rate limits as channels; keys expire after 7 days.
export const LIVECH=/^live-[\w-]{11}$/;const okCh=ch=>IDS.has(ch)||LIVECH.test(ch);
const badCh=ch=>err(ARCH.has(ch)?404:400,ARCH.has(ch)?'This channel has been archived':'bad channel',ARCH.has(ch)?{archived:true}:undefined);
export const BOT={uid:'bot',name:'Charisword Bot',bot:true};
const RULES=['Honour God and one another — speak with love (Eph 4:29).','No profanity, insults or hate.','No spam, flooding or repeated messages.','No outside links except YouTube / Charisword.','Keep prayer requests respectful and confidential.','Repeated violations lead to a temporary mute.'];
export const PINNED={welcome:'📌 Community rules:\n'+RULES.map((r,i)=>`${i+1}. ${r}`).join('\n')+'\nType /help for commands.',announcements:'📌 Official announcements from Charisword Gospel Ministry. Type /live or /schedule in #general.'};
const BAD=/\b(f+u+c+k+\w*|sh+i+t+\w*|b+i+t+c+h+\w*|a+s+s+h+o+l+e+\w*|bastard|dick|pussy|cunt|nigg\w*|fag+\w*|whore|slut|retard\w*|damn)\b/i;
const LINK=/(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|xyz|ru|ly|me|co|info|biz|site|link)\b/gi;const OKLINK=/(youtube\.com|youtu\.be|charisword)/i;
const MAXK=2000;const ent=t=>String(t||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clean=s=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,c=>c==='\n'?'\n':'').trim(); // eslint-disable-line no-control-regex -- strips control chars from user text
const err=(code,msg,extra)=>{const e=new Error(msg);e.code=code;e.extra=extra;return e};
async function put(ch,m){const k='c:'+ch;const lv=LIVECH.test(ch);await run([['RPUSH',k+':ids',m.id],['LTRIM',k+':ids',-MAXK,-1],['HSET',k+':m',m.id,JSON.stringify(m)],['INCR',k+':v'],...(lv?[['EXPIRE',k+':ids',604800],['EXPIRE',k+':m',604800],['EXPIRE',k+':v',604800]]:[['INCR','gv']]),['INCR',dayKey()],['EXPIRE',dayKey(),172800]]);return m}
export const dayKey=()=>'day:'+new Date().toISOString().slice(0,10);
export const pub=m=>{const {orig,...o}=m;return o.hidden?{...o,text:'',img:null,au:null}:o.gone?{...o,text:'',img:null,au:null,reply:null}:o}; // eslint-disable-line no-unused-vars
export {put,id as newId,err};
export const ADMIN={uid:'admin',name:'Charisword Admin',admin:true};
export async function pins(ch){const ids=await one('LRANGE','pin:'+ch,0,-1);if(!ids.length)return [];const raw=await one('HMGET','c:'+ch+':m',...ids);return raw.filter(Boolean).map(x=>{try{return pub(JSON.parse(x))}catch(e){return null}}).filter(m=>m&&!m.hidden)}
const botSay=(ch,text,extra={})=>put(ch,{id:id(),uid:'bot',name:BOT.name,bot:true,text,ts:Date.now(),...extra});
// Typing indicators: short-lived hash per conversation (uid -> {n:name,t:ts}); entries older than 6 s are ignored.
export async function typingOf(k){const all=await one('HGETALL',k);const now=Date.now();const out=[];for(let i=0;i<all.length;i+=2){const t=J(all[i+1]);if(t&&now-t.t<6000)out.push({uid:all[i],name:t.n})}return out.slice(0,5)}
export async function state(ch,v){if(!okCh(ch))throw badCh(ch);const k='c:'+ch;const [cv,gv]=await run([['GET',k+':v'],['GET','gv']]);const typing=await typingOf('typ:c:'+ch);
 if(v!=null&&String(v)===String(cv??0))return {same:true,v:+(cv||0),gv:+(gv||0),typing};
 const [ids,total]=await run([['LRANGE',k+':ids',-100,-1],['LLEN',k+':ids']]);let ms=[];if(ids.length){const raw=await one('HMGET',k+':m',...ids);ms=raw.filter(Boolean).map(x=>{try{return JSON.parse(x)}catch(e){return null}}).filter(Boolean)}
 ms=ms.map(pub);
 return {v:+(cv||0),gv:+(gv||0),messages:ms,mine:[],more:total>ids.length,pinned:PINNED[ch]||null,pins:await pins(ch),typing}}
export async function older(ch,before){if(!okCh(ch))throw badCh(ch);const k='c:'+ch;const all=await one('LRANGE',k+':ids',0,-1);const i=all.indexOf(String(before));if(i<=0)return {messages:[],more:false};
 const ids=all.slice(Math.max(0,i-50),i);const raw=await one('HMGET',k+':m',...ids);const ms=raw.filter(Boolean).map(x=>{try{return JSON.parse(x)}catch(e){return null}}).filter(Boolean).map(pub);return {messages:ms,more:i-50>0}}
// Members: status + presence. Only approved members appear in presence lists.
export async function getUser(uid){const r=await one('HGET','users',uid);if(!r)return null;let u={};try{u=JSON.parse(r)}catch(e){return null}if(u.st==='new')u.st='pending';return u}
const ONLINE=45000;
async function presence(){const all=await one('HGETALL','pres');const out=[],off=[];const now=Date.now();const gone=[];
 for(let i=0;i<all.length;i+=2){try{const p=JSON.parse(all[i+1]);if(now-p.ts<ONLINE)out.push({uid:all[i],name:p.name,av:p.av||null});else if(now-p.ts>30*86400e3)gone.push(['HDEL','pres',all[i]]);else off.push({uid:all[i],name:p.name,av:p.av||null,ts:p.ts})}catch(e){}}
 if(gone.length)await run(gone);return {online:out.sort((a,b)=>a.name.localeCompare(b.name)),offline:off.sort((a,b)=>b.ts-a.ts).slice(0,100).map(({uid,name,av,ts})=>({uid,name,av,seen:ts}))}}
export async function online(){const p=await presence();return {online:p.online.slice(0,100),count:p.online.length}}
// Free pass (v28): unless an admin turns on 'Require approval', joining is instant and earlier pending requests are promoted.
export const needApproval=async()=>(await one('GET','cfg:approval'))==='1';
export async function promote(uid,u){const nu={...u,st:'ok',ok:Date.now(),auto:true};await run([['HSET','users',uid,JSON.stringify(nu)],['HSET','pres',uid,JSON.stringify({name:u.name,av:u.av||null,ts:Date.now()})]]);await welcome(u.name);return nu}
const cidOf=(a,b)=>a<b?a+'.'+b:b+'.'+a;
export async function heartbeat(u){if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true});
 let rec=await getUser(u.uid);let st=rec?.st||'none';if(st==='pending'&&!await needApproval()){rec=await promote(u.uid,{...rec,name:u.name,av:u.av||null});st='ok'}
 if(st==='ok'){await one('HSET','pres',u.uid,JSON.stringify({name:u.name,av:u.av||null,ts:Date.now()}));if(rec.name!==u.name||(rec.av||null)!==(u.av||null))await one('HSET','users',u.uid,JSON.stringify({...rec,name:u.name,av:u.av||null}))}
 const un=st==='ok'?await one('HGETALL','dmu:'+u.uid):[];let unread=0;const dl=[];for(let i=0;i<un.length;i+=2){unread+=+un[i+1]||0;if(+un[i+1]>0)dl.push(['HSET','dmr:'+cidOf(u.uid,un[i]),u.uid+':d',String(Date.now())])}
 if(dl.length)await run(dl); // delivered receipts for every conversation with unread messages
 const last=st==='ok'?await run(CHANNELS.map(([c])=>['LRANGE','c:'+c+':ids',-1,-1])):[];const chv={},chl={};const want=[];CHANNELS.forEach(([c],i)=>{const x=last[i]?.[0];if(x){chv[c]=x;want.push([c,x])}});
 // v29: last-message preview per channel for the WhatsApp-style chat list.
 if(want.length){const raw=await run(want.map(([c,x])=>['HGET','c:'+c+':m',x]));raw.forEach((r,i)=>{const m=J(r);if(!m)return;const p=pub(m);chl[want[i][0]]={ts:m.ts,who:m.uid===u.uid?'You':m.bot?'Bot':String(m.name||'').split(' ')[0],text:p.gone?'Message deleted':p.hidden?'Message hidden':String(p.text||'').replace(/\*\*/g,'').slice(0,80)||(p.img?'📷 Photo':p.au?'🎤 Voice message':'')}})}
 const ring=st==='ok'?(await call.ring(u)).ring:null;
 return {st,unread,chv,chl,ring,...await presence()}}
export function checkUser(b){const uid=String(b.uid||'');if(!/^[a-z0-9]{8,32}$/.test(uid))throw err(400,'bad uid');const c=checkName(b.name);if(!c.ok)throw err(400,c.error);const name=c.name;
 // Only the member's own uploaded photo is accepted; no shared/default photos.
 const av=typeof b.av==='string'&&b.av.startsWith('/api/avatar?u='+uid+'&v=')&&/^\/api\/avatar\?u=[a-z0-9]{8,32}&v=[a-z0-9]{1,12}$/.test(b.av)?b.av:null;return {uid,name,av}}
async function limit(key,max,sec){const [n,t]=await run([['INCR',key],['TTL',key]]);if(n===1||t<0)await run([['EXPIRE',key,sec]]);return n>max}
// v33: generous send limits — bursts are normal in live chat. Over the cap the client quietly queues and retries (429 + retry/after).
async function cap(key,max,sec){const [n,t]=await run([['INCR',key],['TTL',key]]);if(n===1||t<0)await run([['EXPIRE',key,sec]]);return n>max?Math.max(1,t>0?t:sec):0}
const busy=after=>err(429,'Sending…',{retry:true,after:Math.min(after,5)});

// Joining is a request: the member is 'pending' (read-only) until an admin approves it on /admin.
export async function join(u,ip){if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true});
 const prev=await getUser(u.uid);
 const free=!await needApproval();
 if(prev&&(prev.st==='ok'||prev.st==='pending')){if(prev.st==='pending'&&free){await promote(u.uid,{...prev,name:u.name,av:u.av||null,ts:Date.now()});return {ok:true,st:'ok'}}
  await one('HSET','users',u.uid,JSON.stringify({...prev,name:u.name,av:u.av||null,ts:Date.now()}));if(prev.st==='ok')await one('HSET','pres',u.uid,JSON.stringify({name:u.name,av:u.av||null,ts:Date.now()}));return {ok:true,st:prev.st}}
 if(prev?.st==='rejected'&&Date.now()-(prev.rej||0)<3600e3)throw err(429,'Your request was not approved. You can ask again in an hour.');
 if(await limit('rlj:'+ip,10,600))throw err(429,'Too many requests, try later');
 const rec={name:u.name,av:u.av||null,ts:Date.now(),st:'pending',req:Date.now(),joined:prev?.joined||Date.now()};
 if(free){await promote(u.uid,rec);return {ok:true,st:'ok'}}
 await one('HSET','users',u.uid,JSON.stringify(rec));return {ok:true,st:'pending'}}
export const welcome=name=>botSay('welcome',`Welcome to the family, **${name}**! 🙌 We're glad you're here. Please read the pinned rules, introduce yourself, and type /help to see what I can do.`);
async function strike(u,reason,ch){const n=await one('INCR','strk:'+u.uid);await one('EXPIRE','strk:'+u.uid,3600);
 if(n>=3){await one('SET','mute:'+u.uid,'1','EX',600);await one('DEL','strk:'+u.uid);await botSay(ch,`🔇 **${u.name}** has been muted for 10 minutes after repeated violations (${reason}).`,{mod:true});return {muted:600,strikes:n}}
 await botSay(ch,`⚠️ **${u.name}**, your message was hidden: ${reason}. Strike ${n}/3 — please keep to the community rules.`,{mod:true});return {strikes:n}}
async function answer(cmd){const c=cmd.toLowerCase();
 if(c==='/help')return 'Commands: /rules · /services · /live · /schedule · /help. You can also ask me “is there a live service?” or “when is the next service?”';
 if(c==='/rules')return PINNED.welcome;
 if(c==='/live'){try{const l=await fetchLive();return l.live?`🔴 We're LIVE now: **${ent(l.title)||'Live Service'}** — open the Live Service tab or https://youtu.be/${l.videoId}`:'No live stream right now. Live services appear on the home banner the moment they start — turn on Live alerts in Settings.'}catch(e){return 'I could not check the live status just now — please try again shortly.'}}
 if(c==='/services'||c==='/schedule'){try{const x=await fetchChannel();const vs=x.videos||[];const lines=CATS.map(k=>{const v=vs.filter(v=>k.re.test(v.title)).sort((a,b)=>String(b.published).localeCompare(String(a.published)))[0];return `• **${k.name}**${v?` — latest: ${ent(v.title).split('||')[0].trim()} (${new Date(v.published).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})})`:''}`});
   return (c==='/schedule'?'🗓️ Our services (latest broadcasts):\n':'⛪ Charisword services:\n')+lines.join('\n')+`\nAll ${x.count||vs.length} videos are on the Browse page.`}catch(e){return '⛪ Services: Until Prayers · Sunday SuperGathering Service · Midweek Service · Prayer & Prophetic Service.'}}
 return null}
function faq(t){const s=t.toLowerCase();if(!/\?|^(bot|hey bot)/.test(s))return null;
 if(/\b(live|streaming|stream)\b/.test(s))return '/live';if(/\b(when|time|schedule|next service)\b/.test(s))return '/schedule';if(/\b(services?|programs?)\b/.test(s))return '/services';if(/\b(rules?)\b/.test(s))return '/rules';return null}
export async function send(u,b,ip){const ch=String(b.ch||'');if(!okCh(ch))throw badCh(ch);if(RO.has(ch))throw err(403,'#announcements is read-only');
 const lvc=LIVECH.test(ch);if(lvc){if((b.img!=null&&b.img!=='')||(b.au!=null&&b.au!==''))throw err(400,'Live chat is text only');const l=await fetchLive().catch(()=>null);if(!l?.live||'live-'+l.videoId!==ch)throw err(403,'Live chat is closed — this stream is not live',{closed:true})}
 if(b.text!=null&&typeof b.text!=='string')throw err(400,'bad text');const raw=String(b.text||'');if(raw.length>1000)throw err(400,'Message too long (max 1000 characters)');let text=clean(raw);const hasImg=b.img!=null&&b.img!=='';const hasAu=b.au!=null&&b.au!=='';if(!text&&!hasImg&&!hasAu)throw err(400,'Empty message');if(hasImg&&hasAu)throw err(400,'Send the photo and the voice message separately');
 if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true});
 const ust=await getUser(u.uid);if(!ust)throw err(403,'Please join the community first');if(ust.st==='pending')throw err(403,'Your join request is waiting for approval',{pending:true});if(ust.st!=='ok')throw err(403,'Please join the community first');
 const mt=await one('TTL','mute:'+u.uid);if(mt>0)throw err(403,`You are muted for ${Math.ceil(mt/60)} more minute(s)`,{muted:mt});
 {const a=await cap('rlip:'+ip,150,10)||await cap('rlb:'+u.uid,15,5)||await cap('rlm:'+u.uid,90,60);if(a)throw busy(a)}const im=readImg(b,err);if(im&&(await limit('rlimg:'+u.uid,20,3600)||await limit('rlimgip:'+ip,40,3600)))throw err(429,'Too many photos — try again later');
 const vo=readVoice(b,err);if(vo&&(await limit('rlau:'+u.uid,30,3600)||await limit('rlauip:'+ip,60,3600)))throw err(429,'Too many voice messages — try again later');
  const links=(text.match(LINK)||[]).filter(l=>!OKLINK.test(l));
 const reason=BAD.test(text)?'inappropriate language':links.length?'outside links are not allowed':/(.)\1{39,}/.test(text)||(text.length>30&&text===text.toUpperCase()&&/[A-Z]{20}/.test(text))?'spam / shouting':null;
 let reply=null;if(b.reply&&/^[\w]{6,20}$/.test(b.reply)){const r=J(await one('HGET','c:'+ch+':m',b.reply));if(r)reply=replyOf(r)}
 const img=im&&!reason?await storeImg(im,90*86400):null;const au=vo&&!reason?await storeVoice(vo,90*86400):null;const cid=CID.test(String(b.cid||''))?b.cid:null;
 const m={id:id(),uid:u.uid,name:u.name,av:u.av,text:reason?'':text,ts:Date.now(),reply,r:{},...(img?{img}:{}),...(au?{au}:{}),...(cid?{cid}:{}),...(reason?{hidden:true,why:reason,flag:true,orig:text||'[photo]'}:{})};
  await put(ch,m);
 if(reason)return {message:m,mod:await strike(u,reason,ch)};
 if(lvc&&b.yt==='1'&&text&&!text.startsWith('/')){const y=await ytMirror(u.uid,ch.slice(5),text);if(y==='ok')await run([['RPUSH','ytmir:'+ch,JSON.stringify({t:text.slice(0,200),ts:m.ts})],['LTRIM','ytmir:'+ch,-100,-1],['EXPIRE','ytmir:'+ch,21600]]);return {message:m,yt:y}}
 const cmd=!text?null:text.startsWith('/')?text.split(/\s/)[0]:lvc?null:faq(text);if(cmd){const a=await answer(cmd,u,ch);if(a)await botSay(ch,a,{reply:{id:m.id,name:u.name,text:text.slice(0,120)}});else if(text.startsWith('/'))await botSay(ch,`I don't know ${cmd}. Type /help.`)}
 return {message:m}}
const chOf=b=>{const ch=String(b.ch||'');if(!okCh(ch))throw badCh(ch);return ch};
const mutedCheck=async u=>{const mt=await one('TTL','mute:'+u.uid);if(mt>0)throw err(403,`You are muted for ${Math.ceil(mt/60)} more minute(s)`,{muted:mt})};
const save=(ch,m)=>run([['HSET','c:'+ch+':m',m.id,JSON.stringify(m)],['INCR','c:'+ch+':v'],['INCR','gv']]);
export async function react(u,b,ip){if((await getUser(u.uid))?.st!=='ok')throw err(403,'Only approved members can react');const ch=chOf(b);if(await limit('rli:'+ip,60,10))throw err(429,'Slow down');if(await limit('rlr:'+u.uid,30,10))throw err(429,'Slow down');
 const m=J(await one('HGET','c:'+ch+':m',String(b.id)));if(!m)throw err(404,'not found');toggleReact(m,u.uid,String(b.e||''),err);await save(ch,m);return {ok:true,r:m.r}}
const okText=t=>{if(BAD.test(t))throw err(400,'Not saved: please keep to the community rules (inappropriate language)');if((t.match(LINK)||[]).some(l=>!OKLINK.test(l)))throw err(400,'Not saved: outside links are not allowed')};
async function edit(u,b){const ch=chOf(b);if(RO.has(ch))throw err(403,'read-only');await mutedCheck(u);if(await limit('rled:'+u.uid,20,60))throw err(429,'Slow down');const m=J(await one('HGET','c:'+ch+':m',String(b.id)));canEdit(m,u.uid,err);
 if(typeof b.text!=='string'||b.text.length>1000)throw err(400,'Message too long (max 1000 characters)');const t=clean(b.text);if(!t)throw err(400,'Empty message');okText(t);m.text=t;m.ed=Date.now();await save(ch,m);return {message:pub(m)}}
async function unsend(u,b){const ch=chOf(b);if(await limit('rlde:'+u.uid,20,60))throw err(429,'Slow down');const m=J(await one('HGET','c:'+ch+':m',String(b.id)));if(!canDelete(m,u.uid,err))return {ok:true};
 await save(ch,gone(m));await dropImg(m);await dropVoice(m);await run([['LREM','pin:'+ch,0,m.id]]);return {ok:true}}
async function typing(u,b){if(await limit('rlty:'+u.uid,40,60))return {ok:true};const ch=chOf(b);if(RO.has(ch))return {ok:true};const k='typ:c:'+ch;
 if(b.on==='0'){await one('HDEL',k,u.uid);return {ok:true}}await run([['HSET',k,u.uid,JSON.stringify({n:u.name,t:Date.now()})],['EXPIRE',k,20]]);return {ok:true}}
const KEY=/^[A-Za-z0-9_-]{32,64}$/;const hk=k=>createHash('sha256').update('cw-uk:'+k).digest('hex');
// Device-key auth: the first authenticated request claims the uid; later requests must present the same key.
async function auth(uid,k){if(typeof k!=='string'||!KEY.test(k))throw err(401,'Please reload the app (missing device key)');const h=hk(k);const cur=await one('GET','uk:'+uid);
 if(!cur){await one('SET','uk:'+uid,h);return}const a=Buffer.from(cur),b=Buffer.from(h);if(a.length!==b.length||!timingSafeEqual(a,b))throw err(403,'This profile belongs to another device')}
const dm=makeDm({err,limit,getUser,BAD,LINK,OKLINK,clean});const call=makeCall({err,limit,getUser,blocked:dm.blocked,dmCall:dm.call});export const status=makeStatus({err,limit,BAD,LINK,OKLINK,clean});
const needOk=async u=>{const r=await getUser(u.uid);if(r?.st!=='ok')throw err(403,r?.st==='pending'?'Direct messages open once your join request is approved':'Please join the community first',{pending:r?.st==='pending'});if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true})};
export async function handle(method,q,body,ip){if(!configured())throw err(503,'Chat server is not set up yet',{configured:false});
 const a=q.a;if(a==='info')return {configured:true,store:kind(),channels:CHANNELS,ro:[...RO],pinned:PINNED,approval:await needApproval(),turn:!!turnMode(),ytpost:ytPostEnabled()};
 if(typeof a!=='string')throw err(400,'bad action');
 if(a==='online'){if(await limit('rlo:'+ip,30,10))throw err(429,'Slow down');return online()}
 if(a==='state'||a==='older'){if(typeof q.ch!=='string'||q.ch.length>40)throw err(400,'bad channel');if(await limit('rlq:'+ip,400,10))throw err(429,'Slow down')}
 if(a==='yt'){const ch=String(q.ch||'');if(!LIVECH.test(ch))throw badCh(ch);if(await limit('rlyt:'+ip,120,10))throw err(429,'Slow down');const l=await fetchLive().catch(()=>null);if(!l?.live||'live-'+l.videoId!==ch)return {items:[],live:false};const r=await ytChat(ch.slice(5));const mir=((await one('LRANGE','ytmir:'+ch,-100,-1))||[]).map(x=>{try{return JSON.parse(x)}catch{return null}}).filter(Boolean);const norm=t=>String(t||'').replace(/\s+/g,' ').trim().toLowerCase();return {items:(r.items||[]).filter(i=>!mir.some(x=>norm(x.t)===norm(i.text)&&Math.abs((i.ts||0)-x.ts)<300000)),src:r.src}}
 // v34: likes/dislikes + comments (YouTube-style action row)
 if(a==='rx'){if(await limit('rlrx:'+ip,240,10))throw err(429,'Slow down');return votes(String(q.v||''),String(q.d||''))}
 if(a==='cmts'){if(await limit('rlcq:'+ip,120,10))throw err(429,'Slow down');return comments(String(q.v||''))}
 if(a==='vote'){if(method!=='POST')throw err(405,'POST required');if(!body||typeof body!=='object')throw err(400,'bad body');const uid=String(body.uid||'');if(!/^[a-z0-9]{8,32}$/.test(uid))throw err(400,'bad uid');
  if(await limit('rlvote:'+ip,60,60)||await limit('rlvu:'+uid,30,60))throw err(429,'Slow down');await auth(uid,body.k);return vote(String(body.v||''),uid,String(body.s??''))}
 if(a==='state')return state(q.ch,q.v);if(a==='older')return older(q.ch,q.before);
 if(a==='search'){if(typeof q.ch!=='string'||!IDS.has(q.ch)||typeof q.q!=='string')throw err(400,'bad search');if(await limit('rlsq:'+ip,30,60))throw err(429,'Slow down');return {results:await searchKey('c:'+q.ch,q.q)}}
 if(a==='lp'){if(await limit('rllp:'+ip,60,60))throw err(429,'Slow down');const p=await ytPreview(String(q.v||''));if(!p)throw err(400,'bad link');return p}
 if(method!=='POST')throw err(405,'POST required');if(!body||typeof body!=='object'||Array.isArray(body))throw err(400,'bad body');for(const f of ['uid','name','av','ch','text','reply','e','id','k','peer','v','on','reason','note','img','w','h','cid','q','kind','bg','font','st','before','sdp','cand','video','why','au','ad','wf'])if(body[f]!=null&&typeof body[f]!=='string')throw err(400,'bad '+f);
 const big=['send','dmsend','stpost'].includes(a);if(!big&&body.img!=null)throw err(400,'bad img');if(!['send','dmsend'].includes(a)&&body.au!=null)throw err(400,'bad au');const sig=['callstart','callans','callice'].includes(a);
 if(JSON.stringify(body).length>(big?(body.au?1460000:460000):sig?48000:4000))throw err(413,'payload too large');const u=checkUser(body);
 if(await limit('rlpost:'+ip,240,10))throw err(429,'Slow down');await auth(u.uid,body.k);
 if(a==='ytstat')return ytStatus(u.uid);if(a==='ytstart'){await needOk(u);if(await limit('rlyto:'+u.uid,10,600))throw err(429,'Slow down');return ytStart(u.uid)}if(a==='ytoff')return ytDisconnect(u.uid);
 if(a==='cmpost'){await needOk(u);await mutedCheck(u);if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community');if(await limit('rlcm:'+u.uid,6,60)||await limit('rlcmip:'+ip,20,60))throw err(429,'Slow down — try again in a minute');return comment(u,String(body.v||''),body.text,body.re,{BAD,LINK,OKLINK})}
 if(a==='cmdel'){await needOk(u);return uncomment(u,String(body.v||''),String(body.id||''),false)}
 if(a==='hb')return heartbeat(u);if(a==='join')return join(u,ip);if(a==='send')return send(u,body,ip);if(a==='react')return react(u,body,ip);
 if(a==='edit'){await needOk(u);return edit(u,body)}if(a==='unsend'){await needOk(u);return unsend(u,body)}if(a==='typing'){await needOk(u);return body.peer?dm.typing(u,body):typing(u,body)}
 if(a==='dmreact'){await needOk(u);return dm.react(u,body,ip)}if(a==='dmedit'){await needOk(u);await mutedCheck(u);return dm.edit(u,body)}if(a==='dmunsend'){await needOk(u);return dm.unsend(u,body)}
 if(a==='dmsearch'){await needOk(u);if(await limit('rlsq:'+ip,30,60))throw err(429,'Slow down');return dm.search(u,body)}
 if(a==='stlist'){await needOk(u);return status.list(u)}if(a==='stpost'){await needOk(u);await mutedCheck(u);return status.post(u,body,ip)}if(a==='stview'){await needOk(u);return status.view(u,body)}
 if(a==='stviews'){await needOk(u);return status.views(u,body)}if(a==='stdel'){await needOk(u);return status.del(u,body)}
 if(a==='dml'){await needOk(u);return dm.list(u)}if(a==='dmget'){await needOk(u);return dm.get(u,body)}if(a==='dmsend'){await needOk(u);return dm.send(u,body,ip,status)}
 // v29 calls (1:1 WebRTC signaling)
 if(a==='ice'){await needOk(u);if(await limit('rlice:'+u.uid,30,600))throw err(429,'Slow down');return iceServers()}
 if(a==='ring'){await needOk(u);return call.ring(u)}if(a==='callstart'){await needOk(u);return call.start(u,body,ip)}if(a==='callpoll'){await needOk(u);return call.poll(u,body)}
 if(a==='callans'){await needOk(u);return call.answer(u,body)}if(a==='callice'){await needOk(u);return call.cand(u,body)}if(a==='callend'){await needOk(u);return call.end(u,body)}if(a==='calllog'){await needOk(u);return call.log(u)}
 if(a==='block'){await needOk(u);return dm.block(u,body)}if(a==='report'){await needOk(u);return dm.report(u,body,ip)}
 throw err(400,'unknown action')}
