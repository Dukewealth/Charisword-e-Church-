import {useEffect,useState} from 'react';
let bip=null;const subs=new Set();const emit=()=>subs.forEach(f=>f());
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let installed=typeof window!=='undefined'&&standalone();
if(typeof window!=='undefined'){addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;window.__bip=true;emit()});addEventListener('appinstalled',()=>{installed=true;bip=null;emit()});
 matchMedia('(display-mode: standalone)').addEventListener?.('change',e=>{installed=e.matches;emit()})}
export const isIOS=()=>(/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&!/crios|fxios|edgios/i.test(navigator.userAgent);
export function usePWA(){const [,t]=useState(0);useEffect(()=>{const f=()=>t(x=>x+1);subs.add(f);return()=>subs.delete(f)},[]);
 return {installed,canPrompt:!!bip,ios:isIOS(),prompt:async()=>{const e=bip;if(!e)return;bip=null;emit();try{e.prompt();const r=await e.userChoice;if(r?.outcome==='accepted'){installed=true;emit()}}catch(x){}}}}
