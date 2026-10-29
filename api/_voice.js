// Voice notes (v29): Opus in WebM or Ogg (Chrome/Firefox/Android) or AAC in MP4 (older iOS Safari), magic-byte checked,
// ≤ VOICE_MAX bytes, ≤ 5 minutes. Stored in Cloudflare R2 when R2_* env is configured (private bucket; served by a
// 10-minute presigned redirect), otherwise in KV. Served same-origin only, sandboxed, never sniffed, with Range support.
import {randomBytes} from 'node:crypto';import {one,run,configured} from './chatstore.js';import {r2ready,presign} from './_r2.js';import {J} from './_chatx.js';
export const VOICE_MAX=1024*1024;export const AUID=/^a[A-Za-z0-9_-]{22}$/;const WF=/^[0-9a-v]{8,64}$/;
const MIME={webm:'audio/webm',ogg:'audio/ogg',m4a:'audio/mp4'};
const has=(b,s,from,to)=>b.subarray(from,Math.min(to,b.length)).includes(Buffer.from(s,'latin1'));
export function audioType(b){if(!b||b.length<64)return null;
 if(b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3&&has(b,'webm',0,64)&&has(b,'A_OPUS',0,4096))return 'webm';
 if(b.subarray(0,4).toString('latin1')==='OggS'&&has(b,'OpusHead',0,128))return 'ogg';
 if(b.subarray(4,8).toString('latin1')==='ftyp'&&/^(M4A |mp42|isom|iso[2-9]|mp41)$/.test(b.subarray(8,12).toString('latin1'))&&has(b,'mp4a',0,b.length))return 'm4a';
 return null}
// Validates b.au (base64), b.ad (seconds) and b.wf (waveform, 8–64 levels 0–v). Returns null when no voice note is attached.
export function readVoice(b,err){if(b.au==null||b.au==='')return null;
 if(typeof b.au!=='string'||b.au.length>Math.ceil(VOICE_MAX/3)*4+8||!/^[A-Za-z0-9+/]+=*$/.test(b.au))throw err(413,'Voice message too large (max 1 MB)');
 const buf=Buffer.from(b.au,'base64');if(buf.length>VOICE_MAX)throw err(413,'Voice message too large (max 1 MB)');const t=audioType(buf);if(!t)throw err(415,'Voice messages must be Opus (WebM/Ogg) or AAC audio');
 const d=Math.round(+b.ad);if(!(d>=1&&d<=300))throw err(400,'Voice message must be 1 second to 5 minutes');
 return {buf,t,d,wf:WF.test(String(b.wf||''))?String(b.wf):''}}
export async function storeVoice(x,ttl){const id='a'+randomBytes(16).toString('base64url');let r2=false;
 if(r2ready()){const url=presign(`voice/${id}.${x.t}`,600,new Date(),'PUT');if(url){try{const r=await fetch(url,{method:'PUT',body:x.buf,headers:{'Content-Type':MIME[x.t]}});r2=r.ok}catch(e){r2=false}}}
 await one('SET','au:'+id,JSON.stringify(r2?{t:x.t,r2:1}:{t:x.t,b:x.buf.toString('base64')}),'EX',ttl);
 return {id,d:x.d,wf:x.wf,t:x.t}}
export async function dropVoice(m){const id=m?.au?.id;if(!id||!AUID.test(id))return;try{const meta=J(await one('GET','au:'+id));await one('DEL','au:'+id);
 if(meta?.r2){const url=presign(`voice/${id}.${meta.t}`,600,new Date(),'DELETE');if(url)await fetch(url,{method:'DELETE'}).catch(()=>{})}}catch(e){}}
// GET /api/voice/:id
export async function serveVoice(req,res){res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 const fail=(c,m)=>{res.setHeader('Cache-Control','no-store');res.status(c).json({error:m})};
 if(req.method!=='GET'&&req.method!=='HEAD')return fail(405,'method not allowed');if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'origin not allowed');
 if(!configured())return fail(503,'store not configured');const id=String(req.query?.id||'');if(!AUID.test(id))return fail(400,'bad id');
 const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'x').split(',')[0].trim();
 try{const [n,ttl]=await run([['INCR','rlauget:'+ip],['TTL','rlauget:'+ip]]);if(n===1||ttl<0)await run([['EXPIRE','rlauget:'+ip,60]]);if(n>600)return fail(429,'slow down');
  const meta=J(await one('GET','au:'+id));if(!meta||!MIME[meta.t])return fail(404,'gone');
  if(meta.r2){const url=presign(`voice/${id}.${meta.t}`,600);if(!url)return fail(503,'storage unavailable');res.setHeader('Cache-Control','private, max-age=300');res.setHeader('Location',url);return res.status(302).send('')}
  const buf=Buffer.from(meta.b||'','base64');const t=audioType(buf);if(!t)return fail(404,'gone');
  res.setHeader('Content-Type',MIME[t]);res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.setHeader('Content-Disposition','inline; filename="voice.'+t+'"');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Cache-Control','private, max-age=86400');res.setHeader('Accept-Ranges','bytes');
  const m=String(req.headers.range||'').match(/^bytes=(\d*)-(\d*)$/);
  if(m&&(m[1]||m[2])){let s=m[1]?+m[1]:buf.length-+m[2],e=m[1]&&m[2]?+m[2]:buf.length-1;e=Math.min(e,buf.length-1);if(s<0)s=0;
   if(s>e||s>=buf.length){res.setHeader('Content-Range',`bytes */${buf.length}`);return res.status(416).send('')}
   res.setHeader('Content-Range',`bytes ${s}-${e}/${buf.length}`);res.setHeader('Content-Length',String(e-s+1));return res.status(206).send(req.method==='HEAD'?'':buf.subarray(s,e+1))}
  res.setHeader('Content-Length',String(buf.length));return res.status(200).send(req.method==='HEAD'?'':buf)}
 catch(e){return fail(500,'server error')}}
