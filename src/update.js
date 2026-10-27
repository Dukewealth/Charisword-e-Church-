// Keeps clients on the latest deploy. Two independent signals:
//  1) Service worker: registration.update() on load, focus/visibility and every 3 min; a new SW activates
//     immediately (skipWaiting+clientsClaim) and fires controllerchange.
//  2) /version.json (no-cache) compared with the build id baked into this bundle — works even where SW is unavailable.
// Either sets `ready`; the toast offers Refresh, and the update auto-applies on the next in-app navigation or when idle/hidden.
import {useSyncExternalStore} from 'react';
export const BUILD=typeof __BUILD_ID__!=='undefined'?__BUILD_ID__:'dev';
let ready=false,busy=()=>false;const subs=new Set();const set=v=>{if(ready===v)return;ready=v;subs.forEach(f=>f())};
export const useUpdate=()=>useSyncExternalStore(f=>{subs.add(f);return()=>subs.delete(f)},()=>ready);
export const setBusy=f=>{busy=f};
let applying=false;
// Make sure the new service worker is active before reloading, otherwise the old precache would serve the old index.html.
export async function applyUpdate(){if(applying)return;applying=true;try{sessionStorage.setItem('cw-updated','1')}catch(e){}
 try{if(reg){await Promise.race([(async()=>{await reg.update().catch(()=>{});const w=reg.installing||reg.waiting;if(w){w.postMessage({type:'SKIP_WAITING'});
  await new Promise(r=>{navigator.serviceWorker.addEventListener('controllerchange',r,{once:true});w.addEventListener('statechange',()=>w.state==='activated'&&r())})}})(),new Promise(r=>setTimeout(r,10000))])}}catch(e){}
 location.reload()}
export function maybeApply(){if(ready&&!busy())applyUpdate()}
export function forceCheckUpdate(){last=0;return check()}
let reg=null,last=0;async function check(){if(ready&&Date.now()-last<20e3)return;if(!ready&&Date.now()-last<5e3)return;last=Date.now();
 try{await reg?.update()}catch(e){}
 try{const r=await fetch('/version.json?t='+Date.now(),{cache:'no-store'});if(r.ok){const j=await r.json();if(j.build&&BUILD!=='dev'&&j.build!==BUILD)set(true)}}catch(e){}}
export function startUpdates(){if(typeof window==='undefined'||window.__cwUpd)return;window.__cwUpd=1;
 if('serviceWorker' in navigator){const hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='CW_PING')e.source?.postMessage({type:'CW_PONG'})});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController)set(true)});
  navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(r=>{reg=r;r.addEventListener('updatefound',()=>{const w=r.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)set(true)})})}).catch(()=>{})}
 check();setTimeout(check,4000);setInterval(check,3*60e3);addEventListener('focus',check);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});
 // idle: 90 s without input
 let idleT;const poke=()=>{clearTimeout(idleT);idleT=setTimeout(maybeApply,90e3)};['pointerdown','keydown','scroll','touchstart'].forEach(k=>addEventListener(k,poke,{passive:true,capture:true}));poke()}
export const justUpdated=()=>{try{const v=sessionStorage.getItem('cw-updated');sessionStorage.removeItem('cw-updated');return v==='1'}catch(e){return false}};
