// Profile photos: POST (upload/remove, same-origin JSON) and GET (serve image/webp only).
import {createHash,timingSafeEqual} from 'node:crypto';import {run,one,configured} from './chatstore.js';
const OK=/^https:\/\/charisword-echurch(-[\w-]+)?\.vercel\.app$|^http:\/\/localhost:\d+$/;const UID=/^[a-z0-9]{8,32}$/;const KEY=/^[A-Za-z0-9_-]{32,64}$/;
export const MAX=150*1024;
const h=s=>createHash('sha256').update(String(s)).digest('hex');
const same=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
// WebP signature: "RIFF" <size> "WEBP" then a VP8/VP8L/VP8X chunk; RIFF size must match.
export function isWebp(b){return b.length>=20&&b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WEBP'&&/^VP8[ LX]$/.test(b.toString('latin1',12,16))&&b.readUInt32LE(4)+8===b.length}
async function limited(key,max,sec){const [n,t]=await run([['INCR',key],['TTL',key]]);if(n===1||t<0)await run([['EXPIRE',key,sec]]);return n>max}
const ipOf=req=>String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'x').split(',')[0].trim();
export default async function handler(req,res){res.setHeader('Vary','Origin');res.setHeader('X-Content-Type-Options','nosniff');
 const fail=(c,m)=>{res.setHeader('Cache-Control','no-store');res.status(c).json({error:m})};
 // Same-origin only: browsers mark cross-site requests; POST must also carry our Origin.
 if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'origin not allowed');
 const o=req.headers.origin;if(o&&!OK.test(o))return fail(403,'origin not allowed');
 if(!configured())return fail(503,'store not configured');const ip=ipOf(req);
 try{
 if(req.method==='GET'){const u=String(req.query?.u||'');if(!UID.test(u))return fail(400,'bad user');if(await limited('rlag:'+ip,600,60))return fail(429,'slow down');
  const b64=await one('GET','av:'+u);if(!b64)return fail(404,'no photo');const buf=Buffer.from(b64,'base64');if(!isWebp(buf)||buf.length>MAX)return fail(404,'no photo');
  res.setHeader('Content-Type','image/webp');res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.setHeader('Content-Disposition','inline; filename="avatar.webp"');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Cache-Control',req.query?.v?'public, max-age=86400, immutable':'public, max-age=60');return res.status(200).send(buf)}
 if(req.method!=='POST')return fail(405,'method not allowed');if(!o)return fail(403,'origin required');
 let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch(e){b=null}}if(!b||typeof b!=='object'||Array.isArray(b))return fail(400,'bad body');
 const uid=String(b.uid||''),k=String(b.k||'');if(!UID.test(uid)||!KEY.test(k))return fail(400,'bad identity');
 if(await limited('rlau:'+ip,12,600)||await limited('rlauu:'+uid,8,600))return fail(429,'Too many photo changes — try again in a few minutes');
 if(await one('GET','ban:'+uid))return fail(403,'not allowed');
 // Device key: first upload claims the uid's photo slot; later changes need the same key.
 const owner=await one('GET','avk:'+uid);if(owner&&!same(owner,h(k)))return fail(403,'not your photo');
 if(b.remove===true){await run([['DEL','av:'+uid],['DEL','avk:'+uid]]);return res.status(200).json({ok:true,av:null})}
 if(typeof b.img!=='string'||b.img.length>Math.ceil(MAX/3)*4+8||!/^[A-Za-z0-9+/]+=*$/.test(b.img))return fail(413,'Photo too large');
 const buf=Buffer.from(b.img,'base64');if(buf.length>MAX)return fail(413,'Photo too large');if(!isWebp(buf))return fail(415,'Photo must be a WebP image');
 const v=Date.now().toString(36);await run([['SET','av:'+uid,buf.toString('base64')],['SET','avk:'+uid,h(k)]]);
 res.setHeader('Cache-Control','no-store');return res.status(200).json({ok:true,av:`/api/avatar?u=${uid}&v=${v}`})}
 catch(e){return fail(500,'server error')}}
