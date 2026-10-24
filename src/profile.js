import {useEffect,useState} from 'react';
const K='cw-profile';const subs=new Set();export const OWNER_AV='/avatar-emmanuel-256.jpg';
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>(b%36).toString(36)).join('');
function load(){let p=null;try{p=JSON.parse(localStorage.getItem(K)||'null')}catch(e){}
 if(!p||typeof p!=='object')p={};if(!/^[a-z0-9]{8,32}$/.test(p.uid||''))p.uid=rid();if(typeof p.name!=='string'||p.name.trim().length<2)p.name='Emmanuel';if(p.av===undefined)p.av=OWNER_AV;if(p.signedOut===undefined)p.signedOut=false;return p}
let cur=load();try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){}
export const getProfile=()=>cur;
export function setProfile(patch){cur={...cur,...patch};try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){};subs.forEach(f=>f(cur))}
export function resetProfile(extra={}){try{localStorage.removeItem(K)}catch(e){};cur={...load(),uid:rid(),...extra};try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){};subs.forEach(f=>f(cur))}
export function useProfile(){const [p,setP]=useState(cur);useEffect(()=>{subs.add(setP);return()=>subs.delete(setP)},[]);return p}
