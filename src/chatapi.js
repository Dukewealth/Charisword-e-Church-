// Brethren API client. POSTs carry the member identity + device key (server-side auth).
import {getProfile} from './profile.js';import {key} from './avatar.js';
export async function api(a,{ch,v,body,signal,get}={}){const u=`/api/chat?a=${a}${ch?'&ch='+encodeURIComponent(ch):''}${v!=null?'&v='+v:''}`;
 let opt={cache:'no-store',signal};if(body&&!get){const p=getProfile();opt={...opt,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:p.uid,name:p.name,av:p.av||null,k:key(),...body})}}
 const r=await fetch(u,opt);let j={};try{j=await r.json()}catch(e){}if(!r.ok||j.error){const e=new Error(j.error||('HTTP '+r.status));e.status=j.status||r.status;e.data=j;throw e}return j}
