// v28 chat extensions shared by channels (chatcore.js) and DMs (_dm.js): images, edit/delete, reactions, search, link previews.
import {randomBytes} from 'node:crypto';import {run,one} from './chatstore.js';import {isWebp} from './_avatar.js';import {validReact,MAX_REACT_KINDS,plainPreview,EDIT_MS,DEL_MS,IMG_MAX} from '../src/emoji.js';
export const J=x=>{try{return JSON.parse(x)}catch(e){return null}};
export const IMGID=/^i[A-Za-z0-9_-]{22}$/;export const CID=/^[a-z0-9]{6,20}$/;
const isJpeg=b=>b.length>=4&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff&&b[b.length-2]===0xff&&b[b.length-1]===0xd9;
export const imgType=b=>isWebp(b)?'image/webp':isJpeg(b)?'image/jpeg':null;
const dim=v=>{const n=Math.round(+v);return n>=1&&n<=8192?n:null};
// Decodes + validates an uploaded image (base64 JPEG/WebP, magic bytes checked, size capped). Returns null if absent.
export function readImg(b,err){if(b.img==null||b.img==='')return null;if(typeof b.img!=='string'||b.img.length>Math.ceil(IMG_MAX/3)*4+8||!/^[A-Za-z0-9+/]+=*$/.test(b.img))throw err(413,'Image too large (max 300 KB after compression)');
 const buf=Buffer.from(b.img,'base64');if(buf.length>IMG_MAX)throw err(413,'Image too large (max 300 KB after compression)');if(!imgType(buf))throw err(415,'Images must be JPEG or WebP');
 const w=dim(b.w),h=dim(b.h);return {buf,w:w||1,h:h||1}}
export async function storeImg(x,ttl){const id='i'+randomBytes(16).toString('base64url');await one('SET','img:'+id,x.buf.toString('base64'),'EX',ttl);return {id,w:x.w,h:x.h}}
export const dropImg=m=>m?.img?.id&&IMGID.test(m.img.id)?one('DEL','img:'+m.img.id).catch(()=>{}):null;
export const snippet=m=>m.gone?'':m.hidden?'':plainPreview(String(m.text||'')).slice(0,120)||(m.img?'📷 Photo':m.au?'🎤 Voice message':m.call?'📞 Call':'');
export const replyOf=m=>({id:m.id,name:m.name,text:snippet(m),...(m.img&&!m.hidden&&!m.gone?{img:m.img.id}:{})});
// Own-message edit (text only, within EDIT_MS) and delete-for-everyone (within DEL_MS).
export function canEdit(m,uid,err){if(!m)throw err(404,'Message not found');if(m.uid!==uid)throw err(403,'You can only change your own messages');if(m.hidden||m.gone)throw err(400,'This message can no longer be changed');if(Date.now()-m.ts>EDIT_MS)throw err(400,'Messages can be edited for 15 minutes');if(!m.text)throw err(400,'Only text can be edited')}
export function canDelete(m,uid,err){if(!m)throw err(404,'Message not found');if(m.uid!==uid)throw err(403,'You can only delete your own messages');if(m.gone)return false;if(m.call)throw err(400,'Call entries can’t be deleted');if(Date.now()-m.ts>DEL_MS)throw err(400,'Messages can be deleted for everyone within 1 hour');return true}
export const gone=m=>({id:m.id,uid:m.uid,name:m.name,av:m.av||null,ts:m.ts,gone:Date.now(),text:'',r:{}}); // drops img/au/reply
export function toggleReact(m,uid,e,err){if(!validReact(e))throw err(400,'bad reaction');if(!m.r?.[e]&&Object.keys(m.r||{}).length>=MAX_REACT_KINDS)throw err(400,'Too many different reactions on this message');if(m.hidden||m.gone)throw err(400,'hidden');m.r=m.r||{};
 // One reaction per member per message (WhatsApp-style): picking another emoji moves it.
 const had=(m.r[e]||[]).includes(uid);for(const k of Object.keys(m.r)){m.r[k]=(m.r[k]||[]).filter(x=>x!==uid);if(!m.r[k].length)delete m.r[k]}
 if(!had)m.r[e]=[...(m.r[e]||[]),uid].slice(0,500);return m}
// Case-insensitive substring search over the most recent N messages of a conversation.
export async function searchKey(k,q,n=600){q=String(q||'').trim().toLowerCase();if(q.length<2||q.length>60)return [];const ids=await one('LRANGE',k+':ids',-n,-1);if(!ids.length)return [];
 const raw=await one('HMGET',k+':m',...ids);const out=[];for(let i=raw.length-1;i>=0&&out.length<40;i--){const m=J(raw[i]);if(!m||m.hidden||m.gone||m.bot&&m.mod)continue;const t=String(m.text||'');const at=t.toLowerCase().indexOf(q);if(at<0)continue;
  out.push({id:m.id,uid:m.uid,name:m.name,ts:m.ts,text:t.slice(Math.max(0,at-40),at+q.length+80),pre:at>40})}return out}
// Link previews: YouTube only, via the fixed oEmbed endpoint (no user-controlled host => no SSRF). Cached 7 days.
export const YT=/^[A-Za-z0-9_-]{11}$/;
export async function ytPreview(v){if(!YT.test(v))return null;const c=await one('GET','lp:'+v);if(c)return J(c);
 let o=null;try{const ac=new AbortController();const t=setTimeout(()=>ac.abort(),3500);const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+v),{signal:ac.signal,redirect:'error'});clearTimeout(t);
  if(r.ok){const txt=(await r.text()).slice(0,20000);const j=J(txt);if(j)o={v,title:String(j.title||'').slice(0,200),author:String(j.author_name||'').slice(0,100)}}}catch(e){o=null}
 o=o||{v,title:'',author:''};await one('SET','lp:'+v,JSON.stringify(o),'EX',o.title?604800:3600);return o}
// Fixed window: the TTL is set once (re-arming it on every hit would never let a busy key expire).
export const limitN=async(key,max,sec)=>{const [n,t]=await run([['INCR',key],['TTL',key]]);if(n===1||t<0)await run([['EXPIRE',key,sec]]);return n>max};
