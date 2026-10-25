import {checkName} from '../src/name.js';import {createHash,timingSafeEqual} from 'node:crypto';import {makeDm} from './_dm.js';
import {run,one,configured,kind} from './chatstore.js';import {fetchChannel,CATS} from './channelcore.js';import {fetchLive} from './livecore.js';
export const CHANNELS=[['welcome','Welcome new brethren'],['general','Fellowship & conversation'],['prayer-requests','Share needs, we stand with you'],['testimonies','Tell what God has done'],['bible-study','Study the Word together'],['sunday-supergathering','Sunday SuperGathering fellowship'],['announcements','Official updates (read-only)']];
const RO=new Set(['announcements']);const IDS=new Set(CHANNELS.map(c=>c[0]));
export const BOT={uid:'bot',name:'Charisword Bot',bot:true};
const RULES=['Honour God and one another — speak with love (Eph 4:29).','No profanity, insults or hate.','No spam, flooding or repeated messages.','No outside links except YouTube / Charisword.','Keep prayer requests respectful and confidential.','Repeated violations lead to a temporary mute.'];
export const PINNED={welcome:'📌 Community rules:\n'+RULES.map((r,i)=>`${i+1}. ${r}`).join('\n')+'\nType /help for commands.',announcements:'📌 Official announcements from Charisword Gospel Ministry. Type /live or /schedule in #general.'};
const BAD=/\b(f+u+c+k+\w*|sh+i+t+\w*|b+i+t+c+h+\w*|a+s+s+h+o+l+e+\w*|bastard|dick|pussy|cunt|nigg\w*|fag+\w*|whore|slut|retard\w*|damn)\b/i;
const LINK=/(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|xyz|ru|ly|me|co|info|biz|site|link)\b/gi;const OKLINK=/(youtube\.com|youtu\.be|charisword)/i;
const MAXK=2000;const ent=t=>String(t||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clean=s=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,c=>c==='\n'?'\n':'').trim(); // eslint-disable-line no-control-regex -- strips control chars from user text
const err=(code,msg,extra)=>{const e=new Error(msg);e.code=code;e.extra=extra;return e};
async function put(ch,m){const k='c:'+ch;await run([['RPUSH',k+':ids',m.id],['LTRIM',k+':ids',-MAXK,-1],['HSET',k+':m',m.id,JSON.stringify(m)],['INCR',k+':v'],['INCR','gv'],['INCR',dayKey()],['EXPIRE',dayKey(),172800]]);return m}
export const dayKey=()=>'day:'+new Date().toISOString().slice(0,10);
export const pub=m=>{const {orig,...o}=m;return o.hidden?{...o,text:''}:o}; // eslint-disable-line no-unused-vars
export {put,id as newId,err};
export const ADMIN={uid:'admin',name:'Charisword Admin',admin:true};
export async function pins(ch){const ids=await one('LRANGE','pin:'+ch,0,-1);if(!ids.length)return [];const raw=await one('HMGET','c:'+ch+':m',...ids);return raw.filter(Boolean).map(x=>{try{return pub(JSON.parse(x))}catch(e){return null}}).filter(m=>m&&!m.hidden)}
const botSay=(ch,text,extra={})=>put(ch,{id:id(),uid:'bot',name:BOT.name,bot:true,text,ts:Date.now(),...extra});
export async function state(ch,v){if(!IDS.has(ch))throw err(400,'bad channel');const k='c:'+ch;const [cv,gv]=await run([['GET',k+':v'],['GET','gv']]);
 if(v!=null&&String(v)===String(cv??0))return {same:true,v:+(cv||0),gv:+(gv||0)};
 const [ids,total]=await run([['LRANGE',k+':ids',-100,-1],['LLEN',k+':ids']]);let ms=[];if(ids.length){const raw=await one('HMGET',k+':m',...ids);ms=raw.filter(Boolean).map(x=>{try{return JSON.parse(x)}catch(e){return null}}).filter(Boolean)}
 ms=ms.map(pub);
 return {v:+(cv||0),gv:+(gv||0),messages:ms,mine:[],more:total>ids.length,pinned:PINNED[ch]||null,pins:await pins(ch)}}
export async function older(ch,before){if(!IDS.has(ch))throw err(400,'bad channel');const k='c:'+ch;const all=await one('LRANGE',k+':ids',0,-1);const i=all.indexOf(String(before));if(i<=0)return {messages:[],more:false};
 const ids=all.slice(Math.max(0,i-50),i);const raw=await one('HMGET',k+':m',...ids);const ms=raw.filter(Boolean).map(x=>{try{return JSON.parse(x)}catch(e){return null}}).filter(Boolean).map(pub);return {messages:ms,more:i-50>0}}
// Members: status + presence. Only approved members appear in presence lists.
export async function getUser(uid){const r=await one('HGET','users',uid);if(!r)return null;let u={};try{u=JSON.parse(r)}catch(e){return null}if(u.st==='new')u.st='pending';return u}
const ONLINE=45000;
async function presence(){const all=await one('HGETALL','pres');const out=[],off=[];const now=Date.now();const gone=[];
 for(let i=0;i<all.length;i+=2){try{const p=JSON.parse(all[i+1]);if(now-p.ts<ONLINE)out.push({uid:all[i],name:p.name,av:p.av||null});else if(now-p.ts>30*86400e3)gone.push(['HDEL','pres',all[i]]);else off.push({uid:all[i],name:p.name,av:p.av||null,ts:p.ts})}catch(e){}}
 if(gone.length)await run(gone);return {online:out.sort((a,b)=>a.name.localeCompare(b.name)),offline:off.sort((a,b)=>b.ts-a.ts).slice(0,100).map(({uid,name,av})=>({uid,name,av}))}}
export async function online(){const p=await presence();return {online:p.online.slice(0,100),count:p.online.length}}
export async function heartbeat(u){if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true});
 const rec=await getUser(u.uid);const st=rec?.st||'none';
 if(st==='ok'){await one('HSET','pres',u.uid,JSON.stringify({name:u.name,av:u.av||null,ts:Date.now()}));if(rec.name!==u.name||(rec.av||null)!==(u.av||null))await one('HSET','users',u.uid,JSON.stringify({...rec,name:u.name,av:u.av||null}))}
 const un=st==='ok'?await one('HGETALL','dmu:'+u.uid):[];let unread=0;for(let i=1;i<un.length;i+=2)unread+=+un[i]||0;
 return {st,unread,...await presence()}}
export function checkUser(b){const uid=String(b.uid||'');if(!/^[a-z0-9]{8,32}$/.test(uid))throw err(400,'bad uid');const c=checkName(b.name);if(!c.ok)throw err(400,c.error);const name=c.name;
 // Only the member's own uploaded photo is accepted; no shared/default photos.
 const av=typeof b.av==='string'&&b.av.startsWith('/api/avatar?u='+uid+'&v=')&&/^\/api\/avatar\?u=[a-z0-9]{8,32}&v=[a-z0-9]{1,12}$/.test(b.av)?b.av:null;return {uid,name,av}}
async function limit(key,max,sec){const [n]=await run([['INCR',key],['EXPIRE',key,sec]]);return n>max}
// Joining is a request: the member is 'pending' (read-only) until an admin approves it on /admin.
export async function join(u,ip){if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true});
 const prev=await getUser(u.uid);
 if(prev&&(prev.st==='ok'||prev.st==='pending')){await one('HSET','users',u.uid,JSON.stringify({...prev,name:u.name,av:u.av||null,ts:Date.now()}));if(prev.st==='ok')await one('HSET','pres',u.uid,JSON.stringify({name:u.name,av:u.av||null,ts:Date.now()}));return {ok:true,st:prev.st}}
 if(prev?.st==='rejected'&&Date.now()-(prev.rej||0)<3600e3)throw err(429,'Your request was not approved. You can ask again in an hour.');
 if(await limit('rlj:'+ip,10,600))throw err(429,'Too many requests, try later');
 await one('HSET','users',u.uid,JSON.stringify({name:u.name,av:u.av||null,ts:Date.now(),st:'pending',req:Date.now(),joined:prev?.joined||Date.now()}));
 return {ok:true,st:'pending'}}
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
export async function send(u,b,ip){const ch=String(b.ch||'');if(!IDS.has(ch))throw err(400,'bad channel');if(RO.has(ch))throw err(403,'#announcements is read-only');
 if(typeof b.text!=='string')throw err(400,'bad text');if(b.text.length>1000)throw err(400,'Message too long (max 1000 characters)');let text=clean(b.text);if(!text)throw err(400,'Empty message');
 if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true});
 const ust=await getUser(u.uid);if(!ust)throw err(403,'Please join the community first');if(ust.st==='pending')throw err(403,'Your join request is waiting for approval',{pending:true});if(ust.st!=='ok')throw err(403,'Please join the community first');
 const mt=await one('TTL','mute:'+u.uid);if(mt>0)throw err(403,`You are muted for ${Math.ceil(mt/60)} more minute(s)`,{muted:mt});
 if(await limit('rlip:'+ip,20,10))throw err(429,'Slow down a little');
 const flood=await limit('rl:'+u.uid,6,10);const last=await one('GET','last:'+u.uid);await one('SET','last:'+u.uid,text.toLowerCase(),'EX',30);
 const links=(text.match(LINK)||[]).filter(l=>!OKLINK.test(l));
 const reason=flood?'flooding (too many messages)':BAD.test(text)?'inappropriate language':links.length?'outside links are not allowed':last===text.toLowerCase()&&text.length>3?'repeated message (spam)':/(.)\1{14,}/.test(text)||(text.length>30&&text===text.toUpperCase()&&/[A-Z]{20}/.test(text))?'spam / shouting':null;
 let reply=null;if(b.reply&&/^[\w]{6,20}$/.test(b.reply)){const r=await one('HGET','c:'+ch+':m',b.reply);if(r){try{const m=JSON.parse(r);reply={id:m.id,name:m.name,text:m.hidden?'':String(m.text).slice(0,120)}}catch(e){}}}
 const m={id:id(),uid:u.uid,name:u.name,av:u.av,text:reason?'':text,ts:Date.now(),reply,r:{},...(reason?{hidden:true,why:reason,flag:true,orig:text}:{})};
  await put(ch,m);
 if(reason)return {message:m,mod:await strike(u,reason,ch)};
 const cmd=text.startsWith('/')?text.split(/\s/)[0]:faq(text);if(cmd){const a=await answer(cmd,u,ch);if(a)await botSay(ch,a,{reply:{id:m.id,name:u.name,text:text.slice(0,120)}});else if(text.startsWith('/'))await botSay(ch,`I don't know ${cmd}. Type /help.`)}
 return {message:m}}
const EM=new Set(['amen','heart','pray']);
export async function react(u,b,ip){if((await getUser(u.uid))?.st!=='ok')throw err(403,'Only approved members can react');const ch=String(b.ch||'');if(!IDS.has(ch)||!EM.has(b.e))throw err(400,'bad reaction');if(await limit('rli:'+ip,60,10))throw err(429,'Slow down');if(await limit('rlr:'+u.uid,30,10))throw err(429,'Slow down');
 const k='c:'+ch;const raw=await one('HGET',k+':m',String(b.id));if(!raw)throw err(404,'not found');const m=JSON.parse(raw);if(m.hidden)throw err(400,'hidden');
 m.r=m.r||{};const l=new Set(m.r[b.e]||[]);l.has(u.uid)?l.delete(u.uid):l.add(u.uid);m.r[b.e]=[...l].slice(0,500);
 await run([['HSET',k+':m',m.id,JSON.stringify(m)],['INCR',k+':v'],['INCR','gv']]);return {ok:true}}
const KEY=/^[A-Za-z0-9_-]{32,64}$/;const hk=k=>createHash('sha256').update('cw-uk:'+k).digest('hex');
// Device-key auth: the first authenticated request claims the uid; later requests must present the same key.
async function auth(uid,k){if(typeof k!=='string'||!KEY.test(k))throw err(401,'Please reload the app (missing device key)');const h=hk(k);const cur=await one('GET','uk:'+uid);
 if(!cur){await one('SET','uk:'+uid,h);return}const a=Buffer.from(cur),b=Buffer.from(h);if(a.length!==b.length||!timingSafeEqual(a,b))throw err(403,'This profile belongs to another device')}
const dm=makeDm({err,limit,getUser,BAD,LINK,OKLINK,clean});
const needOk=async u=>{const r=await getUser(u.uid);if(r?.st!=='ok')throw err(403,r?.st==='pending'?'Direct messages open once your join request is approved':'Please join the community first',{pending:r?.st==='pending'});if(await one('GET','ban:'+u.uid))throw err(403,'You have been removed from the Brethren community',{banned:true})};
export async function handle(method,q,body,ip){if(!configured())throw err(503,'Chat server is not set up yet',{configured:false});
 const a=q.a;if(a==='info')return {configured:true,store:kind(),channels:CHANNELS,pinned:PINNED};
 if(typeof a!=='string')throw err(400,'bad action');
 if(a==='online'){if(await limit('rlo:'+ip,30,10))throw err(429,'Slow down');return online()}
 if(a==='state'||a==='older'){if(typeof q.ch!=='string'||q.ch.length>40)throw err(400,'bad channel');if(await limit('rlq:'+ip,120,10))throw err(429,'Slow down')}
 if(a==='state')return state(q.ch,q.v);if(a==='older')return older(q.ch,q.before);
 if(method!=='POST')throw err(405,'POST required');if(!body||typeof body!=='object'||Array.isArray(body))throw err(400,'bad body');for(const f of ['uid','name','av','ch','text','reply','e','id','k','peer','v','on','reason','note'])if(body[f]!=null&&typeof body[f]!=='string')throw err(400,'bad '+f);if(JSON.stringify(body).length>4000)throw err(400,'payload too large');const u=checkUser(body);
 if(await limit('rlpost:'+ip,90,10))throw err(429,'Slow down');await auth(u.uid,body.k);
 if(a==='hb')return heartbeat(u);if(a==='join')return join(u,ip);if(a==='send')return send(u,body,ip);if(a==='react')return react(u,body,ip);
 if(a==='dml'){await needOk(u);return dm.list(u)}if(a==='dmget'){await needOk(u);return dm.get(u,body)}if(a==='dmsend'){await needOk(u);return dm.send(u,body,ip)}
 if(a==='block'){await needOk(u);return dm.block(u,body)}if(a==='report'){await needOk(u);return dm.report(u,body,ip)}
 throw err(400,'unknown action')}
