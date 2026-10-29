// v28 logo intro: transparent cut-out logo with an orange glow bloom, scale + blur-in, light sweep and a smooth hand-off
// into the app (~2.3 s). Pure CSS keyframes; tap/click/key to skip; shortened to a gentle fade with prefers-reduced-motion.
// Plays once per browser session; skipped for automated browsers unless ?intro=1 is in the URL.
import {useEffect,useState,useCallback,useRef} from 'react';
const KEY='cw-intro';
function shouldPlay(){try{const q=new URLSearchParams(location.search);if(q.get('intro')==='1')return true;if(q.get('intro')==='0'||navigator.webdriver)return false;return sessionStorage.getItem(KEY)!=='1'}catch(e){return false}}
export default function Intro(){const [on,setOn]=useState(shouldPlay);const [out,setOut]=useState(false);const done=useRef(false);
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const finish=useCallback((fast)=>{if(done.current)return;done.current=true;try{sessionStorage.setItem(KEY,'1')}catch(e){}setOut(fast?'fast':'slow');setTimeout(()=>setOn(false),fast?260:reduced?320:480)},[reduced]);
 useEffect(()=>{if(!on)return;document.documentElement.classList.add('cw-intro-on');const t=setTimeout(()=>finish(false),reduced?900:1900);const k=e=>{if(['Escape','Enter',' '].includes(e.key))finish(true)};addEventListener('keydown',k);
  return()=>{clearTimeout(t);removeEventListener('keydown',k);document.documentElement.classList.remove('cw-intro-on')}},[on,finish,reduced]);
 if(!on)return null;
 return <div className={`cw-intro ${reduced?'rm':''} ${out?'out out-'+out:''}`} onPointerDown={()=>finish(true)} role="presentation" aria-hidden="true">
  <div className="ci-stage"><span className="ci-glow"/><span className="ci-ring"/>
   <span className="ci-logo"><img src="/logo-cut.webp" alt="" draggable="false" decoding="sync" fetchPriority="high"/><span className="ci-sheen"/></span>
   <span className="ci-word">CHARISWORD</span><span className="ci-sub">e-Church</span></div>
  <span className="ci-skip">Tap to skip</span></div>}
