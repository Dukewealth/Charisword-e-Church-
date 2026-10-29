// v29: shared Brethren bits (channel names/icons, pins, call log) used by the desktop list and the mobile app shell.
import {useEffect,useState} from 'react';import {ChevronLeft,Check,ChevronRight,Hand,BookOpenText,Users,Megaphone,Hash,PhoneIncoming,PhoneOutgoing,PhoneMissed,Phone,Video} from 'lucide-react';
import {api} from './chatapi.js';import {Avatar} from './Photo.jsx';import {hm} from './chatkit.jsx';import {startCall,fmtDur} from './Call.jsx';import {WALLS,APPEARS,setWall,setAppear} from './brtheme.js';
// channels come from the server (api/_channels.js / CHAT_CHANNELS); this is only the first-paint fallback.
export const DEF_CH=[['welcome','Welcome new brethren'],['rmd','Daily Rhema Mini Devotional','RMD · Rhema Mini Devotional'],['general','Fellowship & conversation'],['announcements','Official updates (read-only)']];
export const DEF_RO=['announcements'];
export const chName=c=>c?.[2]||String(c?.[0]||'').replace(/(^|-)(\w)/g,(x,a,b)=>(a?' ':'')+b.toUpperCase());
const CHI={welcome:Hand,rmd:BookOpenText,general:Users,announcements:Megaphone};
export const ChIcon=({id,s=40})=>{const I=CHI[id]||Hash;return <span data-ch={id} className="ch-icon shrink-0 rounded-full grid place-items-center bg-[radial-gradient(circle_at_30%_25%,#4a2a10,#1d1209)] text-brand ring-1 ring-brand/30" style={{width:s,height:s}}><I size={Math.round(s*.46)} strokeWidth={1.9} aria-hidden="true"/></span>};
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
export function CallList({openDm,onBefore=()=>{}}){const {l,e}=useCallLog();
 if(l==null)return <RowSkel n={5}/>;
 if(!l.length)return <div className="bm-empty text-center px-8 py-12"><span className="mx-auto w-16 h-16 rounded-full grid place-items-center bg-brand/10 text-brand ring-1 ring-brand/25"><Phone size={26} strokeWidth={1.7}/></span><div className="mt-4 text-[15px] font-semibold">No calls yet</div><p className="mt-1 text-[12.5px] text-white/50 leading-relaxed">{e||'Open a chat and tap the phone or camera to call a brother or sister — free over the internet.'}</p></div>;
 return l.map(c0=>{const c=typeof c0.peer==='string'?{...c0,peer:{uid:c0.peer,name:c0.name||'Member',av:c0.av||null}}:c0;const miss=c.dir==='in'&&c.st!=='ended';const D=miss?PhoneMissed:c.dir==='out'?PhoneOutgoing:PhoneIncoming;return <div key={c.id+c.dir} className="call-log-item flex items-center gap-3 px-4 py-2.5 hover:bg-white/[.03]">
  <button type="button" onClick={()=>openDm(c.peer)} className="shrink-0 bm-press"><Avatar src={c.peer.av} name={c.peer.name} s={46}/></button>
  <button type="button" onClick={()=>openDm(c.peer)} className="min-w-0 flex-1 text-left"><div className={`text-[14.5px] truncate ${miss?'text-red-400':''}`}>{c.peer.name}</div><div className="flex items-center gap-1 text-[11.5px] text-white/45"><D size={13} strokeWidth={2.2} className={miss?'text-red-400':c.st==='ended'?'text-[#53bdeb]':''}/>{shortWhen(c.ts)}{shortWhen(c.ts)===hm(c.ts)?'':`, ${hm(c.ts)}`}{c.st==='ended'&&c.dur?` · ${fmtDur(c.dur)}`:c.st==='declined'?' · Declined':c.st==='busy'?' · Busy':c.st!=='ended'?(c.dir==='in'?' · Missed':' · No answer'):''}</div></button>
  <button type="button" onClick={()=>{onBefore();buzz();startCall(c.peer,c.video)}} aria-label={`${c.video?'Video':'Voice'} call ${c.peer.name}`} className="call-accent bm-press w-11 h-11 grid place-items-center rounded-full text-brand hover:bg-white/10">{c.video?<Video size={21} strokeWidth={1.8}/>:<Phone size={20} strokeWidth={1.8}/>}</button></div>})}
// v30 iOS bits ---------------------------------------------------------------
const useEsc=f=>useEffect(()=>{const k=e=>{if(e.key==='Escape')f()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[f]);
export const IosBack=({onClick,label='Back'})=><button type="button" onClick={onClick} aria-label={label} className="conv-back ios-back h-11 -ml-1.5 pr-1 flex items-center text-[var(--tint)]"><ChevronLeft size={32} strokeWidth={2.3} aria-hidden="true"/></button>;
// iOS action sheet: grouped actions + separate bold Cancel. actions=[{label,onClick,destructive,cls,icon}]
export function IosSheet({title,msg,actions,onClose,cls=''}){useEsc(onClose);
 return <div className={`ios-sheet-wrap fixed inset-0 z-[88] flex items-end md:items-center justify-center ${cls}`} onClick={onClose}><div className="ios-dim absolute inset-0"/>
  <div role="dialog" aria-label={title||'Actions'} onClick={e=>e.stopPropagation()} className="ios-sheet relative w-full max-w-[420px] px-2 md:px-0" style={{paddingBottom:'calc(8px + env(safe-area-inset-bottom))'}}>
   <div className="ios-sgroup">{(title||msg)&&<div className="ios-shead">{title&&<div className="font-semibold">{title}</div>}{msg&&<div className="mt-0.5">{msg}</div>}</div>}
    {actions.filter(Boolean).map((a,i)=><button key={i} type="button" onClick={()=>{buzz(6);onClose();a.onClick()}} className={`ios-sbtn ${a.destructive?'ios-red':''} ${a.cls||''}`}>{a.icon&&<span className="ios-sicon">{a.icon}</span>}{a.label}</button>)}</div>
   <button type="button" onClick={onClose} className="ios-sgroup ios-sbtn ios-cancel mt-2 w-full">Cancel</button></div></div>}
// iOS context menu: blurred backdrop, optional reaction bar, lifted preview, rounded menu list (icons on the right).
export function IosMenu({preview,top,items,onClose,right,cls='',label='Actions'}){useEsc(onClose);
 return <div className={`ios-ctx fixed inset-0 z-[88] flex flex-col justify-center px-3 ${cls}`} onClick={onClose} role="dialog" aria-label={label}><div className="ios-blur absolute inset-0"/>
  <div className={`relative flex flex-col gap-2 w-full max-w-[420px] mx-auto ${right?'items-end':'items-start'}`} onClick={e=>e.stopPropagation()}>
   {top}{preview&&<div className="ios-ctx-prev w-full">{preview}</div>}
   <div role="menu" className="ios-ctx-menu w-[250px]">{items.filter(Boolean).map((a,i)=><button key={i} role="menuitem" type="button" onClick={()=>{buzz(6);onClose();a.onClick()}} className={`ios-mi ${a.destructive?'ios-red':''} ${a.cls||''}`}><span className="flex-1 text-left truncate">{a.label}</span>{a.icon&&<span className="ios-mi-ic">{a.icon}</span>}</button>)}</div></div></div>}
// Wallpaper + appearance (Brethren only, per device).
export function ThemeSheet({look,onClose}){useEsc(onClose);const light=look.scheme==='light';
 return <div className="theme-sheet ios-sheet-wrap fixed inset-0 z-[85] flex items-end md:items-center justify-center" onClick={onClose}><div className="ios-dim absolute inset-0"/><div role="dialog" aria-label="Chat wallpaper and appearance" onClick={e=>e.stopPropagation()} className="sheet ios-card-sheet relative w-full md:w-[440px] rounded-t-[14px] md:rounded-[14px] px-4 pt-2" style={{paddingBottom:'calc(18px + env(safe-area-inset-bottom))'}}>
  <div className="mx-auto w-9 h-[5px] rounded-full bg-[var(--fill)] md:hidden"/>
  <div className="relative flex items-center h-11"><div className="absolute inset-x-0 text-center text-[17px] font-semibold">Chat Wallpaper</div><button type="button" onClick={onClose} className="theme-done relative ml-auto text-[17px] font-semibold text-[var(--tint)]">Done</button></div>
  <div className="ios-sect mt-2">Appearance</div>
  <div className="ios-seg appear-seg" role="radiogroup" aria-label="Appearance">{APPEARS.map(a=><button key={a.id} type="button" role="radio" aria-checked={look.appear===a.id} onClick={()=>{buzz(6);setAppear(a.id)}} className={`appear-${a.id} ${look.appear===a.id?'ios-seg-on':''}`}>{a.name}</button>)}</div>
  <p className="ios-foot">Automatic follows your phone’s light or dark mode.</p>
  <div className="ios-sect mt-3">Wallpaper</div>
  <div className="grid grid-cols-3 gap-2.5">{WALLS.map(t=>{const sw=light&&t.lsw?t.lsw:t.sw;return <button key={t.id} type="button" onClick={()=>{buzz(8);setWall(t.id)}} aria-pressed={look.wall===t.id} className={`theme-opt theme-${t.id} ios-press text-center ${look.wall===t.id?'bm-theme-on':''}`}>
   <span className={`wall-prev block h-[104px] rounded-[12px] relative overflow-hidden ring-1 ring-[var(--sep)]`} data-wall={t.id} style={{background:sw[0]}}><span className="absolute left-2 top-3 h-4 w-[60%] rounded-[8px]" style={{background:sw[1]}}/><span className="absolute right-2 top-9 h-4 w-[55%] rounded-[8px]" style={{background:sw[2]}}/><span className="absolute left-2 top-[60px] h-4 w-[45%] rounded-[8px]" style={{background:sw[1]}}/>{look.wall===t.id&&<span className="absolute right-1.5 bottom-1.5 w-5 h-5 rounded-full grid place-items-center bg-[var(--tint)] text-white"><Check size={13} strokeWidth={3}/></span>}</span>
   <span className={`block mt-1.5 text-[12px] ${look.wall===t.id?'font-semibold':'opacity-70'}`}>{t.name}</span></button>})}</div></div></div>}
// Inset grouped list cell.
export const Cell=({icon,bg,label,detail,onClick,cls='',chevron=true,children,destructive})=>{const C=onClick?'button':'div';return <C {...(onClick?{type:'button',onClick}:{})} className={`ios-cell ${cls}`}>{icon&&<span className="ios-cell-ic" style={{background:bg}}>{icon}</span>}<span className={`ios-cell-body ${destructive?'ios-red':''}`}><span className="flex-1 min-w-0 truncate text-left">{label}</span>{children}{detail!=null&&<span className="ios-detail">{detail}</span>}{onClick&&chevron&&<ChevronRight size={18} strokeWidth={2.4} className="ios-chev"/>}</span></C>};
