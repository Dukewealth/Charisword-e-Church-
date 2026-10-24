import {cors} from '../_cors.js';import {one,configured} from '../chatstore.js';import {adminConfigured,verifyLogin,issue,clear,session,changePass} from '../_admin.js';import {adminAction,audit} from '../admincore.js';
const ip=req=>String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'x').split(',')[0].trim();
export default async function handler(req,res){if(!cors(req,res))return;res.setHeader('Cache-Control','no-store');const a=String(req.query?.a||'');
 const send=(code,o)=>res.status(code).json(o);
 try{if(a==='status')return send(200,{configured:adminConfigured(),authed:!!(await session(req).catch(()=>null))});
  if(!adminConfigured())return send(503,{error:'Admin not configured',configured:false});
  if(req.method!=='POST')return send(405,{error:'POST required'});
  let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch(e){b={}}}if(!b||typeof b!=='object'||Array.isArray(b))b={};
  if(a==='login'){if(!configured())return send(503,{error:'Store not configured'});const k='rla:'+ip(req);const n=await one('INCR',k);if(n===1)await one('EXPIRE',k,900);
   if(n>5)return send(429,{error:'Too many attempts. Try again in 15 minutes.'});const who=await verifyLogin(b);if(!who)return send(401,{error:'Incorrect passcode',left:5-n});
   await one('DEL',k);await issue(res,who);return send(200,{ok:true})}
  if(a==='logout'){clear(res);return send(200,{ok:true})}
  const who=await session(req);if(!who)return send(401,{error:'Not signed in'});
  if(a==='passcode'){const k='rlpc:'+ip(req);const n=await one('INCR',k);if(n===1)await one('EXPIRE',k,900);if(n>5)return send(429,{error:'Too many attempts. Try again in 15 minutes.'});
   if(typeof b.next!=='string'||b.next!==b.confirm)return send(400,{error:'New passcodes do not match'});const e=await changePass(b.current,b.next);if(e){await audit(who,'passcode-change-failed',{});return send(400,{error:e})}
   await one('DEL',k);await audit(who,'passcode-changed',{note:'all sessions signed out'});clear(res);return send(200,{ok:true,signedOut:true})}
  return send(200,await adminAction(who,a,b))}
 catch(e){send(e.code&&e.code<600?e.code:500,{error:e.code?e.message:'server error'})}}
