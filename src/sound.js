// Global sound policy: always try unmuted; fall back to muted only if the browser blocks, then unmute on first gesture.
import {useEffect,useState} from 'react';import {getSettings,wantQuality} from './settings.js';
const K='cw-sound';let unlocked=false;try{unlocked=sessionStorage.getItem(K)==='1'}catch(e){}try{localStorage.setItem(K+'-pref','on')}catch(e){}
const players=new Set();const subs=new Set();let blocked=false;
const emit=()=>subs.forEach(f=>{try{f()}catch(e){}});
const setBlocked=b=>{if(blocked!==b){blocked=b;emit()}};
const st=p=>{try{return p.getPlayerState()}catch(e){return -9}};
// A real gesture this page-load (sticky user activation) is the source of truth; the stored flag is only a hint.
const active=()=>{const ua=navigator.userActivation;return ua?ua.hasBeenActive:unlocked};
// v33: ask for the preferred quality (hd1080 unless Data Saver) on ready, on every PLAYING and after fullscreen changes.
export function pushQuality(p){const q=wantQuality();for(const x of p?[p]:players){try{x.setPlaybackQuality?.(q)}catch(e){}}}
if(typeof document!=='undefined')document.addEventListener('fullscreenchange',()=>{pushQuality();setTimeout(()=>pushQuality(),800)});
export const isUnlocked=()=>unlocked||active();
export function loud(p){if(getSettings().sound===false)return;try{p.unMute();p.setVolume(100)}catch(e){}}
export function startSound(p){if(!p)return;players.add(p);const q=wantQuality();try{p.setPlaybackQuality?.(q)}catch(e){}
 if(getSettings().sound===false){try{p.mute();p.playVideo()}catch(e){}return}
 loud(p);try{p.playVideo()}catch(e){}
 if(active())return;
 setTimeout(()=>{if(!players.has(p)||unlocked)return;const s=st(p);let m=false;try{m=p.isMuted()}catch(e){}
  if(s!==1&&s!==3){try{p.mute();p.playVideo()}catch(e){}setBlocked(true)}else if(m)setBlocked(true)},1200)}
export function forget(p){players.delete(p);if(![...players].length)setBlocked(false)}
function unlock(){if(getSettings().sound===false)return;if(!active())return;
 let muted=false;players.forEach(p=>{try{if(p.isMuted()||p.getVolume?.()<100)muted=true}catch(e){}});if(unlocked&&!blocked&&!muted)return;
 unlocked=true;try{sessionStorage.setItem(K,'1');localStorage.setItem(K,'1')}catch(e){}
 const was=new Map();players.forEach(p=>{const s=st(p);was.set(p,s);loud(p);if(s!==1&&s!==3&&s!==0&&s!==2&&s!==-9)try{p.playVideo()}catch(e){}});setBlocked(false);
 // Only a player that WAS playing and got paused by the browser on unmute falls back to muted; never revoke the unlock
 // globally (that used to re-mute the banner whenever any other player was legitimately paused).
 setTimeout(()=>players.forEach(p=>{if(was.get(p)===1&&st(p)===2){try{p.mute();p.playVideo()}catch(e){}setBlocked(true)}}),900)}
if(typeof window!=='undefined'){['pointerdown','click','keydown','touchstart','wheel','scroll'].forEach(t=>addEventListener(t,unlock,{capture:true,passive:true}));window.__snd=()=>({unlocked,blocked,n:players.size})}
export function useBlocked(){const [b,setB]=useState(blocked);useEffect(()=>{const f=()=>setB(blocked);subs.add(f);f();return()=>subs.delete(f)},[]);return b}
export function applySoundSetting(){const on=getSettings().sound!==false;players.forEach(p=>{try{if(on){if(unlocked){p.unMute();p.setVolume(100)}}else p.mute()}catch(e){}});if(!on)setBlocked(false)}
