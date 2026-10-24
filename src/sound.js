// Global sound policy: always try unmuted; fall back to muted only if the browser blocks, then unmute on first gesture.
import {useEffect,useState} from 'react';import {getSettings} from './settings.js';
const K='cw-sound';let unlocked=false;try{unlocked=sessionStorage.getItem(K)==='1'}catch(e){}let prefer=true;try{localStorage.setItem(K+'-pref','on')}catch(e){}
const players=new Set();const subs=new Set();let blocked=false;
const emit=()=>subs.forEach(f=>{try{f()}catch(e){}});
const setBlocked=b=>{if(blocked!==b){blocked=b;emit()}};
const st=p=>{try{return p.getPlayerState()}catch(e){return -9}};
export const isUnlocked=()=>unlocked;
export function loud(p){if(getSettings().sound===false)return;try{p.unMute();p.setVolume(100)}catch(e){}}
export function startSound(p){if(!p)return;players.add(p);const q=getSettings().quality;if(q&&q!=='auto')try{p.setPlaybackQuality(q)}catch(e){}
 if(getSettings().sound===false){try{p.mute();p.playVideo()}catch(e){};return}
 loud(p);try{p.playVideo()}catch(e){}
 const ua=navigator.userActivation;if(unlocked&&ua&&ua.hasBeenActive)return;
 setTimeout(()=>{if(!players.has(p)||unlocked)return;const s=st(p);let m=false;try{m=p.isMuted()}catch(e){}
  if(s!==1&&s!==3){try{p.mute();p.playVideo()}catch(e){};setBlocked(true)}else if(m)setBlocked(true)},1200)}
export function forget(p){players.delete(p);if(![...players].length)setBlocked(false)}
function unlock(){if(getSettings().sound===false)return;if(unlocked&&!blocked)return;const ua=navigator.userActivation;if(ua&&!ua.hasBeenActive)return;unlocked=true;try{sessionStorage.setItem(K,'1');localStorage.setItem(K,'1')}catch(e){}
 players.forEach(p=>{loud(p);const s=st(p);if(s!==1&&s!==3&&s!==0&&s!==-9)try{p.playVideo()}catch(e){}});setBlocked(false);
 setTimeout(()=>players.forEach(p=>{if(st(p)===2&&p.__auto!==false){try{p.mute();p.playVideo()}catch(e){};unlocked=false;try{sessionStorage.removeItem(K)}catch(e){};setBlocked(true)}}),900)}
if(typeof window!=='undefined'){['pointerdown','click','keydown','touchstart','wheel','scroll'].forEach(t=>addEventListener(t,unlock,{capture:true,passive:true}));window.__snd=()=>({unlocked,blocked,n:players.size})}
export function useBlocked(){const [b,setB]=useState(blocked);useEffect(()=>{const f=()=>setB(blocked);subs.add(f);f();return()=>subs.delete(f)},[]);return b}
export function applySoundSetting(){const on=getSettings().sound!==false;players.forEach(p=>{try{if(on){if(unlocked){p.unMute();p.setVolume(100)}}else p.mute()}catch(e){}});if(!on)setBlocked(false)}
