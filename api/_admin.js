// Admin auth. Passcode: scrypt hash in KV `admin:passcode` (set via "Change passcode") overrides env ADMIN_PASSCODE.
// Env ADMIN_PASSCODE stays the initial/recovery passcode and must be set (fail closed otherwise).
// Recovery: delete the KV key `admin:passcode` (e.g. `redis-cli DEL admin:passcode` or Upstash console) -> env passcode works again.
// Sessions carry `sv` (KV `admin:sv`); bumping it invalidates every existing admin cookie.
// Later: swap verifyLogin() for Google sign-in with role==='admin'; the session format stays the same.
import crypto from 'node:crypto';import {one} from './chatstore.js';
const COOKIE='cw_admin';const TTL=8*3600;
export const adminConfigured=()=>!!process.env.ADMIN_PASSCODE&&process.env.ADMIN_PASSCODE.length>=6;
const key=()=>crypto.createHash('sha256').update('cw-admin-session:'+(process.env.ADMIN_SESSION_SECRET||'')+':'+process.env.ADMIN_PASSCODE).digest();
const b64=b=>Buffer.from(b).toString('base64url');
const sign=s=>b64(crypto.createHmac('sha256',key()).update(s).digest());
const eq=(a,b)=>{const x=crypto.createHash('sha256').update(String(a)).digest(),y=crypto.createHash('sha256').update(String(b)).digest();return crypto.timingSafeEqual(x,y)};
const scrypt=(pw,salt)=>new Promise((ok,no)=>crypto.scrypt(pw,salt,64,{N:16384,r:8,p:1},(e,k)=>e?no(e):ok(k)));
const sv=async()=>+(await one('GET','admin:sv')||0);
async function checkPass(pw){if(typeof pw!=='string'||!pw||pw.length>200)return false;const h=await one('GET','admin:passcode');
 if(h){const [alg,salt,hash]=String(h).split('$');if(alg!=='scrypt'||!salt||!hash)return false;const k=await scrypt(pw,Buffer.from(salt,'base64'));const ref=Buffer.from(hash,'base64');return ref.length===k.length&&crypto.timingSafeEqual(k,ref)}
 return eq(pw,process.env.ADMIN_PASSCODE)}
// Provider hook: returns the admin identity for a credential, or null.
export async function verifyLogin(body){if(!adminConfigured())return null;return await checkPass(body?.passcode)?{sub:'passcode',role:'admin',via:'passcode'}:null}
export async function issue(res,who){const p=b64(JSON.stringify({...who,sv:await sv(),exp:Math.floor(Date.now()/1000)+TTL}));res.setHeader('Set-Cookie',`${COOKIE}=${p}.${sign(p)}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${TTL}`)}
export function clear(res){res.setHeader('Set-Cookie',`${COOKIE}=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`)}
export async function session(req){if(!adminConfigured())return null;const c=String(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(COOKIE+'='));if(!c)return null;
 const [p,s]=c.slice(COOKIE.length+1).split('.');if(!p||!s)return null;let ok=false;try{ok=eq(sign(p),s)}catch(e){ok=false}if(!ok)return null;
 let o;try{o=JSON.parse(Buffer.from(p,'base64url').toString())}catch(e){return null}if(o.role!=='admin'||!(o.exp>Date.now()/1000))return null;
 try{if((o.sv||0)!==await sv())return null}catch(e){return null}return o}
export const strongEnough=p=>typeof p==='string'&&p.length>=12&&p.length<=200&&new Set(p).size>=5;
export async function changePass(cur,next){if(!await checkPass(cur))return 'Current passcode is incorrect';if(!strongEnough(next))return 'New passcode must be at least 12 characters and not repetitive';if(eq(cur,next))return 'New passcode must differ from the current one';
 const salt=crypto.randomBytes(16);const k=await scrypt(next,salt);await one('SET','admin:passcode',`scrypt$${salt.toString('base64')}$${k.toString('base64')}`);await one('INCR','admin:sv');return null}
