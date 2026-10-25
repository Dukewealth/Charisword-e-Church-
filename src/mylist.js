// "My List" (Netflix-style watchlist). Device-local today; shaped for future account sync:
// {v:1, items:[{id, at}]} — a server adapter can merge by id/at when Google sign-in lands.
import {useEffect,useState} from 'react';
const K='cw-mylist';const subs=new Set();const tsubs=new Set();
const ok=id=>typeof id==='string'&&/^([\w-]{11}|p\d{1,9})$/.test(id);
function load(){try{const d=JSON.parse(localStorage.getItem(K)||'null');if(d&&d.v===1&&Array.isArray(d.items))return d.items.filter(i=>i&&ok(i.id))}catch(e){}return []}
let items=load();
const save=()=>{try{localStorage.setItem(K,JSON.stringify({v:1,items}))}catch(e){}const ids=items.map(i=>i.id);subs.forEach(f=>f(ids))};
export const getList=()=>items.map(i=>i.id);
export const inList=id=>items.some(i=>i.id===id);
export function toggleList(id,title){if(!ok(id))return false;const on=!inList(id);items=on?[{id,at:Date.now()},...items].slice(0,500):items.filter(i=>i.id!==id);save();
 toast(on?'Added to My List':'Removed from My List',title);return on}
export function clearList(){items=[];try{localStorage.removeItem(K)}catch(e){}save()}
export function useMyList(){const [l,setL]=useState(getList);useEffect(()=>{subs.add(setL);setL(getList());return()=>subs.delete(setL)},[]);return l}
// tiny toast bus
let tid=0;export function toast(msg,sub){const t={id:++tid,msg,sub};tsubs.forEach(f=>f(t))}
export function useToast(){const [t,setT]=useState(null);useEffect(()=>{let h;const f=x=>{setT(x);clearTimeout(h);h=setTimeout(()=>setT(null),2200)};tsubs.add(f);return()=>{tsubs.delete(f);clearTimeout(h)}},[]);return t}
