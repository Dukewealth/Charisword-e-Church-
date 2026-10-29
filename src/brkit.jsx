// v29: shared Brethren bits (channel names/icons, pins, call log) used by the desktop list and the mobile app shell.
import {useEffect,useState} from 'react';import {Hand,BookOpenText,Users,Megaphone,Hash,PhoneIncoming,PhoneOutgoing,PhoneMissed,Phone,Video} from 'lucide-react';
import {api} from './chatapi.js';import {Avatar} from './Photo.jsx';import {hm} from './chatkit.jsx';import {startCall,fmtDur} from './Call.jsx';import {THEMES,setBrTheme} from './brtheme.js';
// channels come from the server (api/_channels.js / CHAT_CHANNELS); this is only the first-paint fallback.
export const DEF_CH=[['welcome','Welcome new brethren'],['rmd','Daily Rhema Mini Devotional','RMD · Rhema Mini Devotional'],['general','Fellowship & conversation'],['announcements','Official updates (read-only)']];
export const DEF_RO=['announcements'];
export const chName=c=>c?.[2]||String(c?.[0]||'').replace(/(^|-)(\w)/g,(x,a,b)=>(a?' ':'')+b.toUpperCase());
const CHI={welcome:Hand,rmd:BookOpenText,general:Users,announcements:Megaphone};
export const ChIcon=({id,s=40})=>{const I=CHI[id]||Hash;return <span className="ch-icon shrink-0 rounded-full grid place-items-center bg-[radial-gradient(circle_at_30%_25%,#4a2a10,#1d1209)] text-brand ring-1 ring-brand/30" style={{width:s,height:s}}><I size={Math.round(s*.46)} strokeWidth={1.9} aria-hidden="true"/></span>};
export const PINK='cw-pins';
export const getPins=()=>{try{const v=JSON.parse(localStorage.getItem(PINK)||'null');return Array.isArray(v)?v.slice(0,3):['ch:rmd']}catch(e){return ['ch:rmd']}};
export const savePins=n=>{try{localStorage.setItem(PINK,JSON.stringify(n))}catch(e){}};
// Local-only list prefs (mute / archive) — per device, like WhatsApp's chat settings.
const lsSet=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v.slice(0,200):[]}catch(e){return []}};
export const getMuted=()=>lsSet('cw-mute');export const getArch=()=>lsSet('cw-arch');
export const saveSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v.slice(0,200)))}catch(e){}};
export const shortWhen=ts=>{if(!ts)return '';const d=new Date(ts),n=new Date();if(d.toDateString()===n.toDateString())return hm(ts);const y=new Date(n);y.setDate(n.getDate()-1);if(d.toDateString()===y.toDateString())return 'Yesterday';return d.toLocaleDateString([],{day:'numeric',month:'short'})};
export const buzz=(ms=8)=>{try{navigator.vibrate?.(ms)}catch(e){}};
export function useCallLog(){const [l,setL]=useState(null);const [e,setE]=useState('');useEffect(()=>{let dead=false;api('calllog',{body:{}}).then(r=>{if(!dead)setL(r.calls||[])}).catch(x=>{if(!dead){setE(x.message);setL([])}});return()=>{dead=true}},[]);return {l,e}}
export const RowSkel=({n=4})=><div aria-hidden="true">{Array.from({length:n},(_,i)=><div key={i} className="skel-row flex items-center gap-3 px-4 py-3"><span className="skel w-12 h-12 rounded-full"/><span className="flex-1"><span className="skel block h-3 rounded-full" style={{width:`${48+((i*17)%30)}%`}}/><span className="skel block h-2.5 rounded-full mt-2" style={{width:`${62+((i*13)%25)}%`}}/></span></div>)}</div>;
// Calls log (last 50) with one-tap call back. Used by the desktop sheet and the mobile Calls tab.
export function CallList({openDm,onBefore=()=>{},onNew}){const {l,e}=useCallLog();
 if(l==null)return <RowSkel n={5}/>;
 if(!l.length)return <div className="bm-empty text-center px-8 py-12"><span className="mx-auto w-16 h-16 rounded-full grid place-items-center bg-brand/10 text-brand ring-1 ring-brand/25"><Phone size={26} strokeWidth={1.7}/></span><div className="mt-4 text-[15px] font-semibold">No calls yet</div><p className="mt-1 text-[12.5px] text-white/50 leading-relaxed">{e||'Open a chat and tap the phone or camera to call a brother or sister — free over the internet.'}</p>{onNew&&!e&&<button type="button" onClick={onNew} className="bm-call-cta bm-press mt-4 h-11 px-5 rounded-full grad text-black text-[13px] font-semibold">Start a call</button>}</div>;
 return l.map(c=>{const miss=c.dir==='in'&&c.st!=='ended';const D=miss?PhoneMissed:c.dir==='out'?PhoneOutgoing:PhoneIncoming;return <div key={c.id+c.dir} className="call-log-item flex items-center gap-3 px-4 py-2.5 hover:bg-white/[.03]">
  <button type="button" onClick={()=>openDm(c.peer)} className="shrink-0 bm-press"><Avatar src={c.peer.av} name={c.peer.name} s={46}/></button>
  <button type="button" onClick={()=>openDm(c.peer)} className="min-w-0 flex-1 text-left"><div className={`text-[14.5px] truncate ${miss?'text-red-400':''}`}>{c.peer.name}</div><div className="flex items-center gap-1 text-[11.5px] text-white/45"><D size={13} strokeWidth={2.2} className={miss?'text-red-400':c.st==='ended'?'text-[#53bdeb]':''}/>{shortWhen(c.ts)}{shortWhen(c.ts)===hm(c.ts)?'':`, ${hm(c.ts)}`}{c.st==='ended'&&c.dur?` · ${fmtDur(c.dur)}`:c.st==='declined'?' · Declined':c.st==='busy'?' · Busy':c.st!=='ended'?(c.dir==='in'?' · Missed':' · No answer'):''}</div></button>
  <button type="button" onClick={()=>{onBefore();buzz();startCall(c.peer,c.video)}} aria-label={`${c.video?'Video':'Voice'} call ${c.peer.name}`} className="call-accent bm-press w-11 h-11 grid place-items-center rounded-full text-brand hover:bg-white/10">{c.video?<Video size={21} strokeWidth={1.8}/>:<Phone size={20} strokeWidth={1.8}/>}</button></div>})}
// Chat theme picker (Brethren only).
export function ThemeSheet({cur,onClose}){useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
 return <div className="theme-sheet fixed inset-0 z-[85] bg-black/55 flex items-end md:items-center justify-center fade" onClick={onClose}><div role="dialog" aria-label="Chat theme" onClick={e=>e.stopPropagation()} className="sheet w-full md:w-[420px] rounded-t-[28px] md:rounded-2xl ring-1 ring-white/10 shadow-2xl p-5" style={{paddingBottom:'calc(18px + env(safe-area-inset-bottom))'}}>
  <div className="text-[16px] font-bold">Chat theme</div><p className="text-[12px] text-white/55 mt-0.5">Colours for Brethren chats on this device. Easy on the eyes for long conversations.</p>
  <div className="mt-4 grid grid-cols-4 gap-2.5">{THEMES.map(t=><button key={t.id} type="button" onClick={()=>{buzz(8);setBrTheme(t.id)}} aria-pressed={cur===t.id} className={`theme-opt theme-${t.id} bm-press rounded-2xl p-1.5 text-center ${cur===t.id?'bm-theme-on':''}`}>
   <span className="block h-[86px] rounded-xl relative overflow-hidden" style={{background:t.sw[0]}}><span className="absolute left-2 top-3 h-3.5 w-[58%] rounded-lg rounded-tl-none" style={{background:t.sw[1]}}/><span className="absolute right-2 top-9 h-3.5 w-[52%] rounded-lg rounded-tr-none" style={{background:t.id==='classic'?t.sw[2]:'linear-gradient(160deg,#C8452F,#B45309)'}}/><span className="absolute left-2 bottom-3 w-2.5 h-2.5 rounded-full" style={{background:t.sw[3]}}/></span>
   <span className={`block mt-1.5 text-[11.5px] ${cur===t.id?'font-semibold text-white':'text-white/65'}`}>{t.name}</span></button>)}</div>
  <button type="button" onClick={onClose} className="bm-press mt-5 w-full h-11 rounded-full grad text-black text-[13px] font-semibold">Done</button></div></div>}
