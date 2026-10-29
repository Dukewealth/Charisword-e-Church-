// v29: Brethren-only colour themes (the rest of the app keeps the orange-on-black brand). Stored per device.
import {useEffect,useState} from 'react';
export const THEMES=[{id:'midnight',name:'Midnight',sw:['#0E1320','#232C40','#E0533A','#2DD4BF']},{id:'sunset',name:'Sunset',sw:['#1A1220','#2E2236','#E0533A','#F0ABFC']},{id:'ocean',name:'Ocean',sw:['#0A1A20','#163039','#E0533A','#5EEAD4']},{id:'classic',name:'Classic',sw:['#060606','#232427','#5c2c0d','#ff9f0a']}];
const K='cw-br-theme';const get=()=>{try{const v=localStorage.getItem(K);return THEMES.some(t=>t.id===v)?v:'midnight'}catch(e){return 'midnight'}};
export function setBrTheme(id){try{localStorage.setItem(K,id)}catch(e){}window.dispatchEvent(new Event('cw-br-theme'))}
export function useBrTheme(){const [t,setT]=useState(get);useEffect(()=>{const f=()=>setT(get());addEventListener('cw-br-theme',f);addEventListener('storage',f);return()=>{removeEventListener('cw-br-theme',f);removeEventListener('storage',f)}},[]);return t}
