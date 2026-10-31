import {useEffect,useState} from 'react';
const K='cw-settings';const D={sound:true,previews:true,quality:'hd1080',alerts:false,dataSaver:false};const subs=new Set();
let cur={...D};try{cur={...D,...JSON.parse(localStorage.getItem(K)||'{}')}}catch(e){}
export const getSettings=()=>cur;
export function setSettings(p){cur={...cur,...p};try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){}subs.forEach(f=>f(cur))}
export function useSettings(){const [s,setS]=useState(cur);useEffect(()=>{subs.add(setS);return()=>subs.delete(setS)},[]);return s}
const HK='cw-history';
export const getHistory=()=>{try{const h=JSON.parse(localStorage.getItem(HK)||'[]');return Array.isArray(h)?h.filter(x=>typeof x==='string'):[]}catch(e){return []}};
export function addHistory(id){const h=[id,...getHistory().filter(x=>x!==id)].slice(0,100);try{localStorage.setItem(HK,JSON.stringify(h))}catch(e){}subs.forEach(f=>f(cur))}
export function clearHistory(){try{localStorage.removeItem(HK)}catch(e){}subs.forEach(f=>f({...cur}))}
// Quality hints. YouTube treats setPlaybackQuality/vq as best-effort (usually ignored); the layout-size cap in Cover is what really limits data.
export const saverCap=()=>cur.dataSaver?Math.max(356,Math.round(854/Math.min(2,window.devicePixelRatio||1))):0;
export const wantQuality=()=>cur.dataSaver?'large':cur.quality&&cur.quality!=='auto'?cur.quality:'hd1080';

// v33: minimum CSS layout width for the player (scaled down to fit) so YouTube's size-based ABR allows the wanted quality.
export const minLayout=()=>cur.dataSaver?0:({hd1080:1920,hd720:1280,large:854,medium:640}[wantQuality()]||1920);
