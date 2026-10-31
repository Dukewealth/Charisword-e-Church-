// Brethren API client. POSTs carry the member identity + device key (server-side auth).
import {getProfile} from './profile.js';import {key} from './avatar.js';
export async function api(a,o={}){for(let i=0;;i++){try{return await call(a,o)}catch(e){
  // v33: over the (generous) send cap the server answers 429 {retry,after}: wait and resend quietly instead of failing.
  if(e.data?.retry&&i<6&&!o.signal?.aborted){await new Promise(r=>setTimeout(r,Math.min(5,+e.data.after||1)*1000*(1+Math.random()*.3)));continue}throw e}}}
async function call(a,{ch,v,body,signal,get}={}){const u=`/api/chat?a=${a}${ch?'&ch='+encodeURIComponent(ch):''}${v!=null?'&v='+v:''}`;
 let opt={cache:'no-store',signal};if(body&&!get){const p=getProfile();opt={...opt,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:p.uid,name:p.name,av:p.av||null,k:key(),...body})}}
 const r=await fetch(u,opt);let j={};try{j=await r.json()}catch(e){}if(!r.ok||j.error){const e=new Error(j.error||('HTTP '+r.status));e.status=j.status||r.status;e.data=j;throw e}return j}
