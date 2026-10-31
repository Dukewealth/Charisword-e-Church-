// Direct messages, blocks and reports. Only the two participants can read a conversation;
// every call is authenticated by the member's device key (see auth() in chatcore.js).
// v28: replies, photos, reactions, edit/delete-for-everyone, typing, delivered/seen receipts, search, status replies.
import {run,one} from './chatstore.js';import {plainPreview} from '../src/emoji.js';import {J,readImg,storeImg,dropImg,replyOf,canEdit,canDelete,gone,toggleReact,searchKey,CID} from './_chatx.js';import {readVoice,storeVoice,dropVoice} from './_voice.js';
const UID=/^[a-z0-9]{8,32}$/;const MID=/^[\w]{6,20}$/;const MAX=500;
const cid=(a,b)=>a<b?a+'.'+b:b+'.'+a;
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const REASONS=new Set(['spam','harassment','inappropriate','other']);
const ONLINE=45000;
export function makeDm({err,limit,getUser,BAD,LINK,OKLINK,clean}){
 const peerOf=async(me,b,needOk=true)=>{const p=String(b.peer||'');if(!UID.test(p))throw err(400,'bad member');if(p===me.uid)throw err(400,'You cannot message yourself');
  const u=await getUser(p);if(!u||(needOk&&u.st!=='ok'))throw err(404,'Member not found');return {uid:p,name:u.name,av:u.av||null}};
 const blocked=async(a,b)=>{const [x,y]=await run([['HGET','blk:'+a,b],['HGET','blk:'+b,a]]);return {iBlocked:!!x,theyBlocked:!!y}};
 const okText=t=>{if(BAD.test(t))throw err(400,'Message not sent: please keep to the community rules (inappropriate language)');if((t.match(LINK)||[]).some(l=>!OKLINK.test(l)))throw err(400,'Message not sent: outside links are not allowed')};
 const callLabel=c=>`${c.video?'📹':'📞'} ${c.st==='ended'?(c.video?'Video call':'Voice call'):c.st==='declined'?'Declined call':c.st==='busy'?'Missed call (busy)':'Missed '+(c.video?'video':'voice')+' call'}`;
 const lastOf=m=>m.gone?'Message deleted':m.call?callLabel(m.call):plainPreview(String(m.text||'')).slice(0,80)||(m.img?'📷 Photo':m.au?'🎤 Voice message':'');
 async function list(me){const [ix,un]=await run([['HGETALL','dmi:'+me.uid],['HGETALL','dmu:'+me.uid]]);const unread={};const dl=[];for(let i=0;i<un.length;i+=2){unread[un[i]]=+un[i+1]||0;if(unread[un[i]]>0)dl.push(['HSET','dmr:'+cid(me.uid,un[i]),me.uid+':d',String(Date.now())])}
  if(dl.length)await run(dl);
  const out=[];for(let i=0;i<ix.length;i+=2){const x=J(ix[i+1]);const u=await getUser(ix[i]);if(!x||!u)continue;out.push({uid:ix[i],name:u.name,av:u.av||null,ts:x.ts,last:x.last,mine:x.from===me.uid,unread:unread[ix[i]]||0})}
  out.sort((a,b)=>b.ts-a.ts);return {dms:out.slice(0,100),unread:out.reduce((n,d)=>n+d.unread,0)}}
 // Live bits returned on every poll (even when nothing changed): receipts, typing, presence.
 async function live(me,peer,k){const [rc,ty,pr]=await run([['HGETALL','dmr:'+k.slice(3)],['GET','typ:'+k+':'+peer.uid],['HGET','pres',peer.uid]]);const r={};for(let i=0;i<rc.length;i+=2)r[rc[i]]=+rc[i+1]||0;
  const p=J(pr);return {rc:{d:Math.max(r[peer.uid+':d']||0,r[peer.uid+':s']||0),s:r[peer.uid+':s']||0},typing:!!ty,pres:p?{on:Date.now()-p.ts<ONLINE,seen:p.ts}:null}}
 async function get(me,b){const peer=await peerOf(me,b,false);const k='dm:'+cid(me.uid,peer.uid);const bl=await blocked(me.uid,peer.uid);
  if(b.before!=null){const all=await one('LRANGE',k+':ids',0,-1);const i=all.indexOf(String(b.before));if(i<=0)return {messages:[],more:false};const ids=all.slice(Math.max(0,i-50),i);const raw=await one('HMGET',k+':m',...ids);return {messages:raw.map(J).filter(Boolean),more:i-50>0}}
  const now=String(Date.now());await run([['HDEL','dmu:'+me.uid,peer.uid],['HSET','dmr:'+cid(me.uid,peer.uid),me.uid+':s',now,me.uid+':d',now]]);
  const cv=+(await one('GET',k+':v')||0);const lv=await live(me,peer,k);
  if(b.v!=null&&String(b.v)===String(cv))return {same:true,v:cv,...bl,...lv};
  const [ids,total]=await run([['LRANGE',k+':ids',-100,-1],['LLEN',k+':ids']]);let ms=[];if(ids.length){const raw=await one('HMGET',k+':m',...ids);ms=raw.map(J).filter(Boolean)}
  return {v:cv,peer,messages:ms,more:total>ids.length,...bl,...lv}}
 async function send(me,b,ip,status){const peer=await peerOf(me,b);if(b.text!=null&&typeof b.text!=='string')throw err(400,'bad text');const raw=String(b.text||'');if(raw.length>1000)throw err(400,'Message too long (max 1000 characters)');
  const text=clean(raw);const hasImg=b.img!=null&&b.img!=='';const hasAu=b.au!=null&&b.au!=='';if(!text&&!hasImg&&!hasAu)throw err(400,'Empty message');if(hasImg&&hasAu)throw err(400,'Send the photo and the voice message separately');
  if(await one('GET','ban:'+peer.uid))throw err(404,'Member not found');
  const bl=await blocked(me.uid,peer.uid);if(bl.iBlocked)throw err(403,'You blocked this member — unblock them to send a message');if(bl.theyBlocked)throw err(403,'You can’t message this member');
  const mt=await one('TTL','mute:'+me.uid);if(mt>0)throw err(403,`You are muted for ${Math.ceil(mt/60)} more minute(s)`,{muted:mt});
  {const n=await limit('rldmip:'+ip,150,10)||await limit('rldm:'+me.uid,15,5);if(n)throw err(429,'Sending…',{retry:true,after:2})}
  const known=await one('HEXISTS','dmi:'+me.uid,peer.uid);if(!known&&await limit('rldn:'+me.uid,15,3600))throw err(429,'You have started too many new conversations — try again later');
  if(text)okText(text);
  if(text){const last=await one('GET','dml:'+me.uid);await one('SET','dml:'+me.uid,text.toLowerCase(),'EX',30);if(last===text.toLowerCase()&&text.length>3)throw err(400,'Message not sent: repeated message')}
  const im=readImg(b,err);if(im&&(await limit('rlimg:'+me.uid,20,3600)||await limit('rlimgip:'+ip,40,3600)))throw err(429,'Too many photos — try again later');
  const vo=readVoice(b,err);if(vo&&(await limit('rlau:'+me.uid,30,3600)||await limit('rlauip:'+ip,60,3600)))throw err(429,'Too many voice messages — try again later');
  const k='dm:'+cid(me.uid,peer.uid);
  let reply=null;if(b.reply&&MID.test(b.reply)){const r=J(await one('HGET',k+':m',b.reply));if(r)reply=replyOf(r)}
  // Reply to a status: only the peer's own, still-live status can be quoted.
  let sq=null;if(b.st&&status){const s=await status.get(b.st);if(s&&s.uid===peer.uid)sq={id:s.id,kind:s.kind,text:String(s.text||'').slice(0,80),bg:s.bg,font:s.font,...(s.img?{img:s.img.id}:{})}}
  const img=im?await storeImg(im,90*86400):null;const au=vo?await storeVoice(vo,90*86400):null;const c=CID.test(String(b.cid||''))?b.cid:null;
  const m={id:newId(),uid:me.uid,name:me.name,av:me.av||null,text,ts:Date.now(),r:{},...(reply?{reply}:{}),...(sq?{sq}:{}),...(img?{img}:{}),...(au?{au}:{}),...(c?{cid:c}:{})};const ix=JSON.stringify({ts:m.ts,last:lastOf(m),from:me.uid,id:m.id});
  await run([['RPUSH',k+':ids',m.id],['LTRIM',k+':ids',-MAX,-1],['HSET',k+':m',m.id,JSON.stringify(m)],['INCR',k+':v'],['HSET','dmi:'+me.uid,peer.uid,ix],['HSET','dmi:'+peer.uid,me.uid,ix],['HINCRBY','dmu:'+peer.uid,me.uid,1],['DEL','typ:'+k+':'+me.uid]]);
  return {message:m}}
 const msgOf=async(me,b)=>{const peer=await peerOf(me,b,false);const k='dm:'+cid(me.uid,peer.uid);const id=String(b.id||'');if(!MID.test(id))throw err(400,'bad id');return {peer,k,m:J(await one('HGET',k+':m',id))}};
 const save=(k,m)=>run([['HSET',k+':m',m.id,JSON.stringify(m)],['INCR',k+':v']]);
 // Keep the conversation-list preview in sync when the latest message changes.
 async function relast(me,peer,m){const x=J(await one('HGET','dmi:'+me.uid,peer.uid));if(x?.id!==m.id)return;const ix=JSON.stringify({...x,last:lastOf(m)});await run([['HSET','dmi:'+me.uid,peer.uid,ix],['HSET','dmi:'+peer.uid,me.uid,ix]])}
 async function react(me,b,ip){if(await limit('rli:'+ip,60,10)||await limit('rlr:'+me.uid,30,10))throw err(429,'Slow down');const {peer,k,m}=await msgOf(me,b);if(!m)throw err(404,'not found');
  const bl=await blocked(me.uid,peer.uid);if(bl.iBlocked||bl.theyBlocked)throw err(403,'You can’t react in this conversation');toggleReact(m,me.uid,String(b.e||''),err);await save(k,m);return {ok:true,r:m.r}}
 async function edit(me,b){if(await limit('rled:'+me.uid,20,60))throw err(429,'Slow down');const {peer,k,m}=await msgOf(me,b);canEdit(m,me.uid,err);
  if(typeof b.text!=='string'||b.text.length>1000)throw err(400,'Message too long (max 1000 characters)');const t=clean(b.text);if(!t)throw err(400,'Empty message');okText(t);m.text=t;m.ed=Date.now();await save(k,m);await relast(me,peer,m);return {message:m}}
 async function unsend(me,b){if(await limit('rlde:'+me.uid,20,60))throw err(429,'Slow down');const {peer,k,m}=await msgOf(me,b);if(!canDelete(m,me.uid,err))return {ok:true};const g=gone(m);await save(k,g);await dropImg(m);await dropVoice(m);await relast(me,peer,g);return {ok:true}}
 async function typing(me,b){if(await limit('rlty:'+me.uid,40,60))return {ok:true};const peer=await peerOf(me,b);const key='typ:dm:'+cid(me.uid,peer.uid)+':'+me.uid;
  if(b.on==='0')await one('DEL',key);else await one('SET',key,'1','EX',6);return {ok:true}}
 async function search(me,b){const peer=await peerOf(me,b,false);return {results:await searchKey('dm:'+cid(me.uid,peer.uid),b.q)}}
 async function block(me,b){const peer=await peerOf(me,b,false);if(b.on==='1')await one('HSET','blk:'+me.uid,peer.uid,'1');else await one('HDEL','blk:'+me.uid,peer.uid);return {ok:true,iBlocked:b.on==='1'}}
 async function report(me,b,ip){const peer=await peerOf(me,b,false);const reason=String(b.reason||'other');if(!REASONS.has(reason))throw err(400,'bad reason');
  if(await limit('rlrep:'+me.uid,10,3600)||await limit('rlrepip:'+ip,20,3600))throw err(429,'Too many reports — try again later');
  const note=clean(String(b.note||'')).slice(0,300);let msg=null;
  if(b.id!=null){const id=String(b.id);if(!MID.test(id))throw err(400,'bad id');let r=null,where=null;
   if(b.ch){const ch=String(b.ch);if(!/^[a-z-]{2,30}$/.test(ch))throw err(400,'bad channel');r=J(await one('HGET','c:'+ch+':m',id));where='#'+ch}
   else{r=J(await one('HGET','dm:'+cid(me.uid,peer.uid)+':m',id));where='DM'}
   // Only content from the reported member, in a conversation/channel the reporter can see, is attached.
   if(!r||r.uid!==peer.uid)throw err(404,'Message not found');msg={id:r.id,text:String(r.orig||r.text||'').slice(0,1000)||(r.img?'[photo]':''),ts:r.ts,where,...(r.img?{img:r.img.id}:{})}}
  const rep={id:newId(),ts:Date.now(),by:me.uid,byName:me.name,peer:peer.uid,peerName:peer.name,reason,note,msg,open:true};
  await run([['LPUSH','reports',JSON.stringify(rep)],['LTRIM','reports',0,499]]);return {ok:true}}
 // v29: call outcome as a chat message (missed / declined / duration) from the caller. Missed calls count as unread for the callee.
 async function call(c){const k='dm:'+cid(c.from,c.to);const m={id:newId(),uid:c.from,name:c.fromName,av:c.fromAv||null,text:'',ts:c.end||Date.now(),r:{},call:{id:c.id,video:!!c.video,st:c.st,dur:c.dur||0}};
  const ix=JSON.stringify({ts:m.ts,last:lastOf(m),from:c.from,id:m.id});const cmds=[['RPUSH',k+':ids',m.id],['LTRIM',k+':ids',-MAX,-1],['HSET',k+':m',m.id,JSON.stringify(m)],['INCR',k+':v'],['HSET','dmi:'+c.from,c.to,ix],['HSET','dmi:'+c.to,c.from,ix]];
  if(c.st!=='ended')cmds.push(['HINCRBY','dmu:'+c.to,c.from,1]);await run(cmds);return m}
 return {list,get,send,block,report,react,edit,unsend,typing,search,blocked,call}}
