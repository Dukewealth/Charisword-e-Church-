import {useEffect,useState} from 'react';
const K='cw-settings';const D={sound:true,previews:true,quality:'auto',alerts:false};const subs=new Set();
let cur={...D};try{cur={...D,...JSON.parse(localStorage.getItem(K)||'{}')}}catch(e){}
export const getSettings=()=>cur;
export function setSettings(p){cur={...cur,...p};try{localStorage.setItem(K,JSON.stringify(cur))}catch(e){};subs.forEach(f=>f(cur))}
export function useSettings(){const [s,setS]=useState(cur);useEffect(()=>{subs.add(setS);return()=>subs.delete(setS)},[]);return s}
const HK='cw-history';
export const getHistory=()=>{try{const h=JSON.parse(localStorage.getItem(HK)||'[]');return Array.isArray(h)?h.filter(x=>typeof x==='string'):[]}catch(e){return []}};
export function addHistory(id){const h=[id,...getHistory().filter(x=>x!==id)].slice(0,100);try{localStorage.setItem(HK,JSON.stringify(h))}catch(e){};subs.forEach(f=>f(cur))}
export function clearHistory(){try{localStorage.removeItem(HK)}catch(e){};subs.forEach(f=>f({...cur}))}
