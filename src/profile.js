import {useEffect,useState} from 'react';import {checkName} from './name.js';
// Each device has its own identity. There is NO default name or photo: a new visitor is a guest (name '')
// until they pick a display name in the "Join the Brethren" step or in Settings.
const K='cw-profile';const subs=new Set();const LEGACY_AV='/avatar-emmanuel-256.jpg';
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>(b%36).toString(36)).join('');
const isPhoto=v=>typeof v==='string'&&/^\/api\/avatar\?u=[a-z0-9]{8,32}&v=[a-z0-9]{1,12}$/.test(v);
function load(){let p=null;try{p=JSON.parse(localStorage.getItem(K)||'null')}catch(e){}
 if(!p||typeof p!=='object')p={};if(!/^[a-z0-9]{8,32}$/.test(p.uid||''))p.uid=rid();
 // Migration: older builds gave everyone the name "Emmanuel" and Emmanuel's photo by default.
 if(p.av===LEGACY_AV&&p.name==='Emmanuel'){p.name='';p.joined=false}
 if(!isPhoto(p.av))p.av=null;
 const c=checkName(p.name);p.name=c.ok?c.name:'';if(!p.name)p.joined=false;
 if(p.signedOut===undefined)p.signedOut=false;return p}
let cur=load();try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){}
export const getProfile=()=>cur;
export const displayName=p=>p?.name||'Guest';
export function setProfile(patch){cur={...cur,...patch};try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){}subs.forEach(f=>f(cur))}
export function resetProfile(extra={}){try{localStorage.removeItem(K)}catch(e){}cur={...load(),uid:rid(),name:'',av:null,joined:false,avk:undefined,...extra};try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){}subs.forEach(f=>f(cur))}
export function useProfile(){const [p,setP]=useState(cur);useEffect(()=>{subs.add(setP);return()=>subs.delete(setP)},[]);return p}
