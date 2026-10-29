// GET /api/img/:id — chat and status photos (capability URLs: 128-bit random ids). Served only as
// JPEG/WebP after a magic-byte check, sandboxed, same-origin, never sniffed.
import {one,run,configured} from './chatstore.js';import {IMGID,imgType} from './_chatx.js';
export default async function media(req,res){res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 const fail=(c,m)=>{res.setHeader('Cache-Control','no-store');res.status(c).json({error:m})};
 if(req.method!=='GET'&&req.method!=='HEAD')return fail(405,'method not allowed');if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'origin not allowed');
 if(!configured())return fail(503,'store not configured');const id=String(req.query?.id||'');if(!IMGID.test(id))return fail(400,'bad id');
 const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'x').split(',')[0].trim();
 try{const [n,ttl]=await run([['INCR','rlimgget:'+ip],['TTL','rlimgget:'+ip]]);if(n===1||ttl<0)await run([['EXPIRE','rlimgget:'+ip,60]]);if(n>900)return fail(429,'slow down');
  const b64=await one('GET','img:'+id);if(!b64)return fail(404,'gone');const buf=Buffer.from(b64,'base64');const t=imgType(buf);if(!t)return fail(404,'gone');
  res.setHeader('Content-Type',t);res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.setHeader('Content-Disposition','inline; filename="photo'+(t==='image/webp'?'.webp':'.jpg')+'"');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Cache-Control','private, max-age=86400');return res.status(200).send(buf)}
 catch(e){return fail(500,'server error')}}
