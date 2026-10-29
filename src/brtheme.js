// v30: Brethren look = Appearance (Automatic / Dark / Light, like iOS) + Chat wallpaper. Stored per device.
import {useEffect,useState} from 'react';
// sw = [wallpaper, incoming bubble, outgoing bubble, accent] for the preview tiles
export const WALLS=[
 {id:'default',name:'WhatsApp',sw:['#0B141A','#1F2C34','#144D37','#21C063'],lsw:['#EFEAE2','#FFFFFF','#D9FDD3','#1DAA61']},
 {id:'midnight',name:'Midnight',sw:['#0E1320','#232C40','#144D37','#2DD4BF']},
 {id:'sunset',name:'Sunset',sw:['#1A1220','#2E2236','#144D37','#F0ABFC']},
 {id:'ocean',name:'Ocean',sw:['#0A1A20','#163039','#144D37','#5EEAD4']},
 {id:'classic',name:'Classic',sw:['#060606','#232427','#5c2c0d','#ff9f0a']},
 {id:'plain',name:'Solid',sw:['#000000','#1F1F1F','#144D37','#21C063'],lsw:['#F2F2F7','#FFFFFF','#D9FDD3','#1DAA61']}];
export const THEMES=WALLS; // back-compat
export const APPEARS=[{id:'auto',name:'Automatic'},{id:'dark',name:'Dark'},{id:'light',name:'Light'}];
const KW='cw-br-wall',KA='cw-br-appear',OLD='cw-br-theme';
const ls=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const getWall=()=>{const v=ls(KW)||ls(OLD);return WALLS.some(t=>t.id===v)&&!(v==='midnight'&&!ls(KW))?v:'default'};
const getAppear=()=>{const v=ls(KA);return APPEARS.some(a=>a.id===v)?v:'auto'};
const emit=()=>window.dispatchEvent(new Event('cw-br-theme'));
export function setBrTheme(id){try{localStorage.setItem(KW,id)}catch(e){}emit()}
export const setWall=setBrTheme;
export function setAppear(id){try{localStorage.setItem(KA,id)}catch(e){}emit()}
const mq=()=>typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: light)'):null;
// Returns {wall, appear, scheme}; scheme follows the phone when appearance is Automatic (dark if unknown).
export function useBrLook(){const read=()=>{const a=getAppear();return {wall:getWall(),appear:a,scheme:a==='auto'?(mq()?.matches?'light':'dark'):a}};
 const [s,setS]=useState(read);
 useEffect(()=>{const f=()=>setS(read());const m=mq();addEventListener('cw-br-theme',f);addEventListener('storage',f);m?.addEventListener?.('change',f);return()=>{removeEventListener('cw-br-theme',f);removeEventListener('storage',f);m?.removeEventListener?.('change',f)}},[]);
 return s}
export function useBrTheme(){return useBrLook().wall}
