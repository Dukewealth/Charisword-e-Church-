// Status (WhatsApp-style stories): text or photo, visible to approved members for 24 h.
// Keys: st:<id> (JSON, EX 24h) · sts:<uid> (list of ids) · stx (hash uid -> latest ts) · stw:<id> (viewers hash, EX 24h) · img:<id> (photo, EX 24h)
import {randomBytes} from 'node:crypto';import {run,one} from './chatstore.js';import {J,readImg,storeImg,dropImg} from './_chatx.js';
const DAY=86400;const SID=/^s[A-Za-z0-9_-]{12}$/;export const BGS=8,FONTS=4;const PER_USER=30;
export function makeStatus({err,limit,BAD,LINK,OKLINK,clean}){
 const get=async id=>SID.test(String(id||''))?J(await one('GET','st:'+id)):null;
 const own=async(me,id)=>{const s=await get(id);if(!s)throw err(404,'Status not found or expired');if(s.uid!==me.uid)throw err(403,'Not your status');return s};
 async function post(me,b,ip){const kind=b.kind==='img'?'img':'text';
  if(await limit('rlst:'+me.uid,15,DAY)||await limit('rlstip:'+ip,40,DAY))throw err(429,'You have posted a lot of statuses today — try again later');
  const raw=String(b.text??'');if(raw.length>(kind==='img'?200:300))throw err(400,kind==='img'?'Caption too long (max 200)':'Status too long (max 300 characters)');const text=clean(raw);
  if(kind==='text'&&!text)throw err(400,'Write something for your status');
  if(text){if(BAD.test(text))throw err(400,'Status not posted: please keep to the community rules');if((text.match(LINK)||[]).some(l=>!OKLINK.test(l)))throw err(400,'Status not posted: outside links are not allowed')}
  const ids=await one('LRANGE','sts:'+me.uid,0,-1);if(ids.length>=PER_USER){const raws=await run(ids.map(i=>['GET','st:'+i]));const dead=ids.filter((_,i)=>!raws[i]);if(ids.length-dead.length>=PER_USER)throw err(429,'You have 30 active statuses — delete one first');if(dead.length)await run(dead.map(i=>['LREM','sts:'+me.uid,0,i]))}
  let img=null;if(kind==='img'){const x=readImg(b,err);if(!x)throw err(400,'Choose a photo');img=await storeImg(x,DAY)}
  const n=(v,max)=>Math.max(0,Math.min(max-1,parseInt(v,10)||0));
  const s={id:'s'+randomBytes(9).toString('base64url'),uid:me.uid,name:me.name,av:me.av||null,kind,text,bg:n(b.bg,BGS),font:n(b.font,FONTS),...(img?{img}:{}),ts:Date.now()};
  await run([['SET','st:'+s.id,JSON.stringify(s),'EX',DAY],['RPUSH','sts:'+me.uid,s.id],['EXPIRE','sts:'+me.uid,DAY],['HSET','stx',me.uid,String(s.ts)]]);return {status:s}}
 // Groups of live statuses per member, newest member first; own group first. Blocks are honoured both ways.
 async function groups(me,{admin=false}={}){const all=await one('HGETALL','stx');const now=Date.now();const users=[];const stale=[];
  for(let i=0;i<all.length;i+=2){const ts=+all[i+1];if(!(now-ts<DAY*1000)){stale.push(['HDEL','stx',all[i]]);continue}users.push([all[i],ts])}
  if(stale.length)await run(stale);users.sort((a,b)=>b[1]-a[1]);let top=users.slice(0,admin?300:80);if(me&&!top.some(u=>u[0]===me.uid)&&users.some(u=>u[0]===me.uid))top=[users.find(u=>u[0]===me.uid),...top];
  if(!top.length)return [];
  const lists=await run(top.map(([u])=>['LRANGE','sts:'+u,0,-1]));const flags=await run(top.flatMap(([u])=>[['GET','ban:'+u],...(me?[['HGET','blk:'+me.uid,u],['HGET','blk:'+u,me.uid]]:[])]));const per=me?3:1;
  const ids=lists.flat();const raws=ids.length?await run(ids.map(i=>['GET','st:'+i])):[];const by={};ids.forEach((id,i)=>{const s=J(raws[i]);if(s&&now-s.ts<DAY*1000)(by[s.uid]=by[s.uid]||[]).push(s)});
  const out=[];top.forEach(([u],i)=>{if(flags[i*per]||(me&&u!==me.uid&&(flags[i*per+1]||flags[i*per+2])))return;const items=(by[u]||[]).sort((a,b)=>a.ts-b.ts);if(!items.length)return;const l=items[items.length-1];out.push({uid:u,name:l.name,av:l.av||null,mine:!!me&&u===me.uid,ts:l.ts,items})});
  if(me){const mine=out.find(g=>g.mine);if(mine){const n=await run(mine.items.map(s=>['HLEN','stw:'+s.id]));mine.items.forEach((s,i)=>{s.views=+n[i]||0})}out.sort((a,b)=>(b.mine-a.mine)||(b.ts-a.ts))}
  return out}
 async function list(me){return {groups:await groups(me),max:PER_USER}}
 async function view(me,b){if(await limit('rlsv:'+me.uid,400,600))return {ok:true};const s=await get(b.id);if(!s)throw err(404,'Status not found or expired');
  if(s.uid!==me.uid)await run([['HSET','stw:'+s.id,me.uid,JSON.stringify({name:me.name,av:me.av||null,ts:Date.now()})],['EXPIRE','stw:'+s.id,DAY]]);return {ok:true}}
 async function views(me,b){const s=await own(me,b.id);const all=await one('HGETALL','stw:'+s.id);const out=[];for(let i=0;i<all.length;i+=2){const v=J(all[i+1]);if(v)out.push({uid:all[i],name:v.name,av:v.av||null,ts:v.ts})}return {views:out.sort((a,b)=>b.ts-a.ts).slice(0,500)}}
 async function remove(s){await run([['DEL','st:'+s.id],['DEL','stw:'+s.id],['LREM','sts:'+s.uid,0,s.id]]);await dropImg(s);const left=await one('LRANGE','sts:'+s.uid,0,-1);const raws=left.length?await run(left.map(i=>['GET','st:'+i])):[];const live=raws.map(J).filter(Boolean);
  if(live.length)await one('HSET','stx',s.uid,String(Math.max(...live.map(x=>x.ts))));else await one('HDEL','stx',s.uid)}
 async function del(me,b){const s=await own(me,b.id);await remove(s);return {ok:true}}
 async function adminDel(id){const s=await get(id);if(!s)throw err(404,'Status not found or expired');await remove(s);return s}
 return {get,post,list,view,views,del,groups,adminDel}}
