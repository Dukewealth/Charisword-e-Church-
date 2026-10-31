// v34: subtle connectivity pill. Offline → glass pill explains cached content; back online → brief confirmation.
import {useEffect,useState} from 'react';
import {WifiOff,Wifi} from 'lucide-react';
export default function Net(){
  const [off,setOff]=useState(()=>typeof navigator!=='undefined'&&navigator.onLine===false);const [back,setBack]=useState(false);
  useEffect(()=>{let t;const o=()=>{setOff(true);setBack(false)};const n=()=>{setOff(false);setBack(true);clearTimeout(t);t=setTimeout(()=>setBack(false),2600)};
    addEventListener('offline',o);addEventListener('online',n);return()=>{removeEventListener('offline',o);removeEventListener('online',n);clearTimeout(t)}},[]);
  if(!off&&!back)return null;
  return <div className={`net-pill glass-strong ${off?'off':'on'}`} role="status" aria-live="polite">
    {off?<WifiOff size={15} aria-hidden="true"/>:<Wifi size={15} aria-hidden="true"/>}
    <span>{off?'You’re offline — showing saved content':'Back online'}</span></div>;
}
