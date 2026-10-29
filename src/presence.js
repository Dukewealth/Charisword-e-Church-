// App-wide presence: members heartbeat from any page; guests just read who's online.
import {useEffect,useState} from 'react';import {api} from './chatapi.js';import {getProfile,setProfile} from './profile.js';
let cur={online:[],offline:[],unread:0,chv:{},ready:false};const subs=new Set();
const set=p=>{cur={...cur,...p,ready:true};subs.forEach(f=>f(cur))};
export const usePresence=()=>{const [s,setS]=useState(cur);useEffect(()=>{subs.add(setS);return()=>subs.delete(setS)},[]);return s};
export async function beat(){const p=getProfile();if(p.signedOut)return;
 try{if(p.joined&&p.name){const r=await api('hb',{body:{}});set({online:r.online||[],offline:r.offline||[],unread:r.unread||0,chv:r.chv||{},chl:r.chl||{}});if(r.ring)window.dispatchEvent(new CustomEvent('cw-ring',{detail:r.ring}));
   if(r.st&&r.st!==p.st){if(r.st==='none')setProfile({joined:false,st:null});else setProfile({st:r.st})}}
  else{const r=await api('online');set({online:r.online||[],offline:[],unread:0})}}
 catch(e){if(e.data?.banned)setProfile({joined:false,st:'banned'})}}
let started=false;
export function startPresence(){if(started)return;started=true;beat();setInterval(()=>{if(document.visibilityState==='visible')beat()},15000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')beat()})}
