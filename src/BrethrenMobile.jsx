// v29: Brethren on mobile as its own messaging app — compact header, Status strip, segmented Chats / Channels / Calls,
// swipeable chat rows (pin · mute · archive), channel group, floating compose, skeletons and empty states.
import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,MessageSquarePlus,EllipsisVertical,Pin,PinOff,BellOff,Bell,Archive,ArchiveRestore,ArrowLeft,X,CheckCheck,Lock,Phone,Video,Radio,Users,Settings,Palette,Camera,CircleDashed,MailCheck,PhoneCall,Sparkles} from 'lucide-react';
import {usePresence} from './presence.js';import {Avatar,usePhoto} from './Photo.jsx';import {idTs,markRead} from './chatkit.jsx';import {startCall} from './Call.jsx';
import {chName,ChIcon,getPins,savePins,getMuted,getArch,saveSet,shortWhen,buzz,RowSkel,CallList} from './brkit.jsx';
const TABS=[['chats','Chats'],['channels','Channels'],['calls','Calls']];
export default function MobileHome({ok,pending,dms,dmsLoaded,chs,ro,unreadCh,show,openDm,onNew,onNewCall,onAddStatus,onTheme,flash,status}){
 const pres=usePresence();const on=useMemo(()=>new Set(pres.online.map(o=>o.uid)),[pres.online]);
 const [tab,setTab0]=useState(()=>{try{return sessionStorage.getItem('cw-bm-tab')||'chats'}catch(e){return 'chats'}});
 const setTab=t=>{if(t===tab)return;buzz(6);setTab0(t);setOpenKey(null);try{sessionStorage.setItem('cw-bm-tab',t)}catch(e){}scroller.current?.scrollTo({top:0})};
 const [q,setQ]=useState('');const [searching,setSearching]=useState(false);const [pins,setPins]=useState(getPins);const [muted,setMuted]=useState(getMuted);const [arch,setArch]=useState(getArch);
 const [showArch,setShowArch]=useState(false);const [openKey,setOpenKey]=useState(null);const [sheet,setSheet]=useState(null);const [menu,setMenu]=useState(false);const scroller=useRef();const inp=useRef();
 const ph=usePhoto(t=>flash(t,/fail|over|could|please|too|must|not/i.test(t)));
 useEffect(()=>{if(searching)inp.current?.focus()},[searching]);
 const pin=k=>{const has=pins.includes(k);const n=has?pins.filter(x=>x!==k):[k,...pins];if(n.length>3){flash('You can pin up to 3 chats',1);return}setPins(n);savePins(n);buzz(10);flash(has?'Chat unpinned':'Chat pinned')};
 const mute=k=>{const has=muted.includes(k);const n=has?muted.filter(x=>x!==k):[k,...muted];setMuted(n);saveSet('cw-mute',n);buzz(10);flash(has?'Notifications on':'Chat muted')};
 const archive=k=>{const has=arch.includes(k);const n=has?arch.filter(x=>x!==k):[k,...arch];setArch(n);saveSet('cw-arch',n);buzz(12);flash(has?'Chat unarchived':'Chat archived');if(has&&n.length===0)setShowArch(false)};
 const items=useMemo(()=>{const l=pres.chl||{};const c=chs.map(x=>{const p=l[x[0]];return {key:'ch:'+x[0],t:'ch',id:x[0],name:chName(x),desc:x[1],ts:p?.ts||0,prev:p?`${p.who}: ${p.text}`:x[1],unread:unreadCh(x[0])?1:0,ro:ro.includes(x[0])}});
  const d=(ok?dms:[]).map(x=>({key:'dm:'+x.uid,t:'dm',id:x.uid,d:x,name:x.name,ts:x.ts||0,prev:x.last||'',mine:!!x.mine,unread:x.unread||0}));
  const pi=k=>{const i=pins.indexOf(k);return i<0?99:i};return [...c,...d].sort((a,b)=>pi(a.key)-pi(b.key)||b.ts-a.ts)},[chs,ro,pres.chl,dms,ok,pins,unreadCh]);
 const qq=q.trim().toLowerCase();const match=x=>!qq||x.name.toLowerCase().includes(qq)||String(x.prev).toLowerCase().includes(qq);
 const live=items.filter(x=>!arch.includes(x.key)&&match(x));const archived=items.filter(x=>arch.includes(x.key));
 const chanList=(showArch?archived:live).filter(x=>x.t==='ch');const dmList=(showArch?archived:live).filter(x=>x.t==='dm');
 const unreadN=items.filter(x=>x.unread&&!muted.includes(x.key)&&!arch.includes(x.key)).length;const chUnread=items.some(x=>x.t==='ch'&&x.unread&&!muted.includes(x.key));
 const go=x=>{if(openKey){setOpenKey(null);return}buzz(5);x.t==='ch'?show({t:'ch',id:x.id}):openDm(x.d)};
 const markAll=()=>{let n=0;for(const c of chs){const v=pres.chv?.[c[0]];if(v){markRead('ch:'+c[0],idTs(v));n++}}setMenu(false);flash(n?'Channels marked as read':'All caught up')};
 const acts=x=>[{k:'pin',label:pins.includes(x.key)?'Unpin':'Pin',I:pins.includes(x.key)?PinOff:Pin,cls:'bg-[#3b3c42]',run:()=>pin(x.key)},{k:'mute',label:muted.includes(x.key)?'Unmute':'Mute',I:muted.includes(x.key)?Bell:BellOff,cls:'bg-[#55463a]',run:()=>mute(x.key)},{k:'arch',label:arch.includes(x.key)?'Unarchive':'Archive',I:arch.includes(x.key)?ArchiveRestore:Archive,cls:'grad text-black',run:()=>archive(x.key)}];
 const row=x=><BmRow key={x.key} x={x} on={x.t==='dm'&&on.has(x.id)} pinned={pins.includes(x.key)} muted={muted.includes(x.key)} open={openKey===x.key} setOpen={setOpenKey} onTap={()=>go(x)} onLong={()=>{buzz(15);setSheet(x)}} actions={acts(x)}/>;
 const lockedNote=<div className="bm-locked mx-4 my-3 rounded-2xl bm-glass px-4 py-3 flex items-center gap-3 text-[12.5px] text-white/60"><Lock size={18} className="text-brand shrink-0"/>{pending?'Chats and calls unlock once a moderator approves you.':'Join to message and call brethren.'}</div>;
 return <div className="bm-app fixed inset-0 z-30 flex flex-col bg-[#060606]" data-tab={tab}>
  <header className="bm-head shrink-0 relative z-10 bm-glass-head" style={{paddingTop:'env(safe-area-inset-top)'}}>
   <div className="h-14 pl-4 pr-1.5 flex items-center gap-0.5">
    {searching?<div className="bm-search flex-1 flex items-center gap-1 fade"><button type="button" onClick={()=>{setSearching(false);setQ('')}} aria-label="Close search" className="bm-ibtn -ml-2"><ArrowLeft size={22}/></button>
      <div className="flex-1 h-10 flex items-center gap-2 rounded-full bg-white/[.07] ring-1 ring-white/10 px-3.5"><Search size={16} className="text-white/45 shrink-0"/><input ref={inp} value={q} onChange={e=>setQ(e.target.value)} maxLength={40} placeholder="Search chats & channels" aria-label="Search chats" className="chat-filter flex-1 min-w-0 bg-transparent outline-none text-[14px] placeholder-white/35"/>{q&&<button type="button" onClick={()=>setQ('')} aria-label="Clear search" className="text-white/55"><X size={16}/></button>}</div></div>
    :<><button type="button" onClick={()=>{setShowArch(false);setTab('chats')}} className="bm-word flex items-baseline gap-1.5 min-w-0 text-left" aria-label="Brethren — chats"><img src="/logo-cut.webp" alt="" className="bm-logo w-[30px] h-[30px] self-center -ml-0.5 mr-0.5"/><span className="text-[23px] font-extrabold tracking-[-.02em] leading-none">Brethren</span><span className="bm-dot w-[7px] h-[7px] rounded-full grad self-center mt-1"/></button>
     <span className="bm-online ml-2 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white/[.06] text-[11.5px] text-white/60"><span className="w-1.5 h-1.5 rounded-full bg-[#3ddc84]"/>{pres.online.length} online</span>
     <span className="ml-auto flex items-center">
      <button type="button" onClick={()=>{buzz(5);setSearching(true)}} aria-label="Search" className="bm-search-btn bm-ibtn"><Search size={21}/></button>
      {ok&&<button type="button" onClick={()=>{buzz(5);onNew()}} aria-label="New chat" className="new-chat bm-ibtn"><MessageSquarePlus size={21}/></button>}
      <button type="button" onClick={()=>setMenu(v=>!v)} aria-label="More options" aria-expanded={menu} className="bm-menu-btn bm-ibtn"><EllipsisVertical size={21}/></button></span></>}
   </div>
   {!searching&&<div className="px-4 pb-2.5"><div role="tablist" aria-label="Brethren sections" className="bm-seg relative grid grid-cols-3 h-10 p-1 rounded-full bg-white/[.06] ring-1 ring-white/[.06]">
    <span aria-hidden="true" className="bm-seg-ind absolute top-1 bottom-1 left-1 rounded-full grad shadow-[0_4px_18px_rgba(255,106,0,.35)]" style={{width:'calc((100% - 8px)/3)',transform:`translateX(${TABS.findIndex(t=>t[0]===tab)*100}%)`}}/>
    {TABS.map(([k,l])=><button key={k} type="button" role="tab" aria-selected={tab===k} onClick={()=>{setShowArch(false);setTab(k)}} className={`bm-tab bm-tab-${k} relative z-[1] flex items-center justify-center gap-1.5 text-[13px] font-semibold transition-colors ${tab===k?'text-black':'text-white/65'}`}>{l}
     {k==='chats'&&unreadN>0&&<span className={`bm-tab-n min-w-[18px] h-[18px] px-1 rounded-full text-[11px] grid place-items-center ${tab===k?'bg-black text-brand':'grad text-black'}`}>{unreadN>99?'99+':unreadN}</span>}
     {k==='channels'&&chUnread&&tab!==k&&<span className="w-1.5 h-1.5 rounded-full grad"/>}</button>)}</div></div>}
   {ph.input}
  </header>
  <div ref={scroller} className="bm-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain noscroll" style={{paddingBottom:'calc(150px + env(safe-area-inset-bottom))'}} onScroll={()=>openKey&&setOpenKey(null)}>
   {tab==='chats'&&<div key="chats" className="bm-pane fade">
    {showArch?<div className="bm-arch-head flex items-center gap-2 px-2 h-12"><button type="button" onClick={()=>setShowArch(false)} aria-label="Back to chats" className="bm-ibtn"><ArrowLeft size={21}/></button><span className="text-[15px] font-semibold">Archived</span><span className="ml-auto mr-3 text-[11px] text-white/40">Swipe to unarchive</span></div>
    :<>{!qq&&status&&<div className="bm-status">{status}</div>}
     {!qq&&archived.length>0&&<button type="button" onClick={()=>{buzz(5);setShowArch(true)}} className="bm-arch-row w-full flex items-center gap-4 px-4 h-12 text-left text-[14px] text-white/80 hover:bg-white/[.03]"><span className="w-12 grid place-items-center text-brand"><Archive size={20}/></span>Archived<span className="ml-auto text-[12px] text-brand font-semibold">{archived.length}</span></button>}</>}
    {chanList.length>0&&<section className="bm-group bm-channels mx-3 mt-2 rounded-[22px] bm-glass overflow-hidden" aria-label="Channels"><div className="bm-gh flex items-center gap-1.5 px-4 pt-3 pb-1 text-[11px] uppercase tracking-[.14em] bm-chan-h font-semibold"><Radio size={13}/>Channels<span className="ml-auto normal-case tracking-normal text-white/50 font-normal">{chanList.length}</span></div><div className="chat-list">{chanList.map(row)}</div></section>}
    <section className="bm-group bm-dms mt-3" aria-label="Chats">{(chanList.length>0||dmList.length>0)&&<div className="bm-gh flex items-center gap-1.5 px-5 pt-2 pb-1 text-[11px] uppercase tracking-[.14em] text-white/40 font-semibold"><Users size={13}/>Chats</div>}
     {!ok?lockedNote:!dmsLoaded?<RowSkel n={3}/>:<div className="chat-list">{dmList.map(row)}</div>}
     {ok&&dmsLoaded&&!dmList.length&&!showArch&&(qq?<div className="bm-noresult text-center py-10 px-8"><span className="mx-auto w-12 h-12 rounded-full grid place-items-center bg-white/[.06] text-white/50"><Search size={20}/></span><div className="mt-3 text-[14.5px] font-semibold">No results</div><p className="mt-1 text-[12.5px] text-white/50">No chats match “{q.trim()}”. Try another name or word.</p></div>
      :<div className="bm-empty mx-4 mt-1 rounded-[22px] bm-glass px-5 py-6 text-center"><span className="mx-auto w-14 h-14 rounded-full grid place-items-center bg-brand/10 text-brand ring-1 ring-brand/25"><Sparkles size={24} strokeWidth={1.7}/></span><div className="mt-3 text-[15px] font-semibold">Start a conversation</div><p className="mt-1 text-[12.5px] text-white/50 leading-relaxed">Message a brother or sister privately, send a voice note, or call — all inside Charisword.</p><button type="button" onClick={onNew} className="bm-press mt-4 h-11 px-5 rounded-full grad text-black text-[13px] font-semibold">Find brethren</button></div>)}
    </section>
    {!showArch&&!qq&&<p className="mt-6 px-8 text-center text-[11px] text-white/50">Swipe a chat left to pin, mute or archive · long-press for more</p>}
   </div>}
   {tab==='channels'&&<div key="channels" className="bm-pane fade px-3 pt-2">
    {live.filter(x=>x.t==='ch').map(x=><button key={x.key} type="button" onClick={()=>go(x)} onContextMenu={e=>{e.preventDefault();setSheet(x)}} className="chan bm-chcard bm-press w-full mb-2.5 rounded-[22px] bm-glass p-3.5 flex items-start gap-3 text-left" data-key={x.key}>
     <ChIcon id={x.id} s={52}/><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5"><span className={`truncate text-[15.5px] ${x.unread?'font-bold':'font-semibold'}`}>{x.name}</span>{x.ro&&<Lock size={13} className="text-white/40 shrink-0" aria-label="read-only"/>}{muted.includes(x.key)&&<BellOff size={13} className="text-white/40 shrink-0" aria-label="muted"/>}<span className={`ml-auto shrink-0 text-[11px] ${x.unread?'text-brand font-semibold':'text-white/40'}`}>{shortWhen(x.ts)}</span></span>
      <span className="block text-[12px] text-white/45 truncate">{x.desc}</span><span className={`mt-1.5 flex items-center gap-2 text-[13px] ${x.unread?'text-white/85':'text-white/55'}`}><span className="truncate flex-1">{x.ts?x.prev:'No messages yet — say hello 👋'}</span>{x.unread>0&&<span className={`ch-dot w-2.5 h-2.5 rounded-full shrink-0 ${muted.includes(x.key)?'bg-white/40':'grad'}`} aria-label="unread"/>}</span></span></button>)}
    {!live.some(x=>x.t==='ch')&&<p className="text-center text-[12.5px] text-white/40 py-10">{qq?'No channels match.':'No channels yet.'}</p>}
    <p className="mt-4 px-6 text-center text-[11px] text-white/50">Channels are open to every member of the Brethren. #announcements is read-only.</p></div>}
   {tab==='calls'&&<div key="calls" className="bm-pane fade pt-1">{ok?<><div className="bm-gh px-5 pt-2 pb-1 text-[11px] uppercase tracking-[.14em] text-white/40 font-semibold">Recent</div><CallList openDm={openDm} onNew={onNewCall}/></>:lockedNote}</div>}
  </div>
  {ok&&!searching&&<button type="button" onClick={()=>{buzz(10);tab==='calls'?onNewCall():onNew()}} aria-label={tab==='calls'?'New call':'New chat'} className="bm-fab fixed right-4 z-[35] w-[58px] h-[58px] rounded-[20px] grad text-black grid place-items-center shadow-[0_10px_30px_rgba(255,106,0,.45)]" style={{bottom:'calc(76px + env(safe-area-inset-bottom))'}}>{tab==='calls'?<PhoneCall size={24} strokeWidth={2}/>:<MessageSquarePlus size={24} strokeWidth={2}/>}</button>}
   {menu&&<><div className="fixed inset-0 z-[70]" onClick={()=>setMenu(false)}/><div role="menu" className="bm-menu absolute right-2 top-[calc(52px+env(safe-area-inset-top))] z-[71] w-56 rounded-2xl bm-glass-strong py-1.5 shadow-2xl pop">
    {ok&&<MI I={CircleDashed} l="New status" run={()=>{setMenu(false);onAddStatus()}}/>}
    {ok&&<MI I={PhoneCall} l="New call" run={()=>{setMenu(false);onNewCall()}}/>}
    <MI I={MailCheck} l="Mark channels read" run={markAll}/>
    {arch.length>0&&<MI I={Archive} l={`Archived (${arch.length})`} run={()=>{setMenu(false);setTab('chats');setShowArch(true)}}/>}
    <MI I={Palette} l="Chat theme" run={()=>{setMenu(false);onTheme()}}/>
    <MI I={Camera} l="Profile photo" run={()=>{setMenu(false);ph.pick()}}/>
    <MI I={Settings} l="Settings" run={()=>{setMenu(false);window.dispatchEvent(new CustomEvent('cw-nav',{detail:'Settings'}))}}/></div></>}
  {sheet&&<ActionSheet x={sheet} acts={acts(sheet)} onClose={()=>setSheet(null)} onRead={sheet.t==='ch'?()=>{const v=pres.chv?.[sheet.id];if(v)markRead('ch:'+sheet.id,idTs(v));setSheet(null)}:null} onCall={sheet.t==='dm'?v=>{setSheet(null);startCall(sheet.d,v)}:null}/>}
 </div>}
const MI=({I,l,run})=><button type="button" role="menuitem" onClick={run} className="w-full flex items-center gap-3 px-4 h-11 text-[13.5px] text-left hover:bg-white/[.06] active:bg-white/[.1]"><I size={18} className="text-white/60"/>{l}</button>;
// One chat row: drag left to reveal actions (snaps), tap to open, long-press / right-click for the action sheet.
function BmRow({x,on,pinned,muted,open,setOpen,onTap,onLong,actions}){const W=actions.length*74;const [drag,setDrag]=useState(null);const g=useRef(null);const sup=useRef(false);const ch=x.t==='ch';
 const base=open?-W:0;const tx=drag??base;
 const down=e=>{if(e.button>0)return;sup.current=false;const s={x0:e.clientX,y0:e.clientY,base,lock:null,id:e.pointerId,hit:false};s.t=setTimeout(()=>{if(!s.lock){sup.current=true;s.lock='long';onLong()}},520);g.current=s};
 const move=e=>{const s=g.current;if(!s||s.lock==='long'||s.lock==='v')return;const dx=e.clientX-s.x0,dy=e.clientY-s.y0;if(!s.lock){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;clearTimeout(s.t);s.lock=Math.abs(dx)>Math.abs(dy)?'h':'v';if(s.lock==='h'){try{e.currentTarget.setPointerCapture(s.id)}catch(er){}}else return}
  const v=Math.max(-W-28,Math.min(0,s.base+dx));const past=v<-W/2.4;if(past!==s.hit){s.hit=past;buzz(8)}setDrag(v)};
 const up=()=>{const s=g.current;g.current=null;if(!s)return;clearTimeout(s.t);if(s.lock==='h'){sup.current=true;const v=drag??s.base;setDrag(null);setOpen(v<-W/2.4?x.key:null)}};
 const cancel=()=>{const s=g.current;g.current=null;if(s)clearTimeout(s.t);setDrag(null)};
 return <div className={`bm-row relative overflow-hidden ${open?'bm-row-open':''}`}>
  <div className="bm-acts absolute inset-y-0 right-0 flex" style={{width:W}} aria-hidden={!open}>{actions.map(a=><button key={a.k} type="button" tabIndex={open?0:-1} onClick={()=>{a.run();setOpen(null)}} className={`bm-act bm-act-${a.k} w-[74px] h-full flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${a.cls}`}><a.I size={20}/>{a.label}</button>)}</div>
  <button type="button" onClick={()=>{if(sup.current){sup.current=false;return}onTap()}} onContextMenu={e=>{e.preventDefault();onLong()}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
   className={`${ch?'chan':'dm-item'} wa-list-item bm-item relative w-full flex items-center gap-3 px-4 py-[11px] text-left bg-[#060606] ${ch?'bm-in-group':''}`} data-key={x.key} style={{transform:tx?`translateX(${tx}px)`:undefined,transition:drag==null?'transform .26s cubic-bezier(.2,.9,.3,1.1)':'none',touchAction:'pan-y'}}>
   <span className="relative shrink-0">{ch?<ChIcon id={x.id} s={50}/>:<span className={`bm-av block rounded-full ${on?'bm-on':''}`}><Avatar src={x.d.av} name={x.d.name} s={50}/></span>}{on&&<span className="bm-pres absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#3ddc84] ring-[3px] ring-[#060606]" aria-label="online"/>}</span>
   <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5"><span className={`truncate text-[15px] ${x.unread?'text-white font-bold':'text-white/90 font-medium'}`}>{x.name}</span>{x.ro&&<Lock size={12} className="text-white/50 shrink-0" aria-label="read-only"/>}<span className={`ml-auto shrink-0 text-[11px] ${x.unread&&!muted?'text-brand font-semibold':'text-white/40'}`}>{shortWhen(x.ts)}</span></span>
    <span className="flex items-center gap-1.5 mt-[3px]">{x.mine&&<CheckCheck size={15} className="text-[#53bdeb] shrink-0" aria-label="sent"/>}<span className={`block truncate text-[13px] ${x.unread?'text-white/80':'text-white/50'}`}>{x.prev||'\u00a0'}</span>
     <span className="ml-auto flex items-center gap-1.5 shrink-0 pl-1">{muted&&<BellOff size={14} className="mute-ic text-white/50" aria-label="Muted"/>}{pinned&&<Pin size={14} className="pin-ic text-white/40 rotate-45" aria-label="Pinned"/>}
      {ch?x.unread>0&&<span className={`ch-dot wa-unread w-[20px] h-[20px] rounded-full grid place-items-center text-[10.5px] font-bold ${muted?'!bg-white/30 !text-black':''}`} aria-label="unread">●</span>
      :x.unread>0&&<span className={`dm-badge wa-unread min-w-[20px] h-5 px-1.5 rounded-full text-[11.5px] font-bold grid place-items-center ${muted?'!bg-white/30 !text-black':''}`}>{x.unread>99?'99+':x.unread}</span>}</span></span></span></button></div>}
function ActionSheet({x,acts,onClose,onRead,onCall}){useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
 const ch=x.t==='ch';return <div className="bm-sheet-wrap fixed inset-0 z-[80] bg-black/55 flex items-end fade" onClick={onClose}><div role="dialog" aria-label={`${x.name} options`} onClick={e=>e.stopPropagation()} className="chat-ctx sheet w-full rounded-t-[28px] bm-glass-strong pt-2 shadow-2xl" style={{paddingBottom:'calc(10px + env(safe-area-inset-bottom))'}}>
  <div className="mx-auto w-10 h-1 rounded-full bg-white/20"/>
  <div className="flex items-center gap-3 px-5 pt-3 pb-3 border-b border-white/[.06]">{ch?<ChIcon id={x.id} s={44}/>:<Avatar src={x.d.av} name={x.d.name} s={44}/>}<div className="min-w-0"><div className="text-[15px] font-semibold truncate">{x.name}</div><div className="text-[12px] text-white/45 truncate">{ch?x.desc:'Direct message'}</div></div></div>
  {onCall&&<div className="grid grid-cols-2 gap-2 px-4 pt-3"><button type="button" onClick={()=>onCall(false)} className="bm-press h-14 rounded-2xl bg-white/[.06] flex flex-col items-center justify-center gap-1 text-[11.5px]"><Phone size={19} className="text-brand"/>Voice call</button><button type="button" onClick={()=>onCall(true)} className="bm-press h-14 rounded-2xl bg-white/[.06] flex flex-col items-center justify-center gap-1 text-[11.5px]"><Video size={20} className="text-brand"/>Video call</button></div>}
  <div className="py-2">{acts.map(a=><button key={a.k} type="button" onClick={()=>{a.run();onClose()}} className={`${a.k==='pin'?'ctx-pin ':''}w-full flex items-center gap-4 px-5 h-[52px] text-[14.5px] text-left active:bg-white/[.08]`}><a.I size={20} className="text-white/60"/>{a.label} chat</button>)}
   {onRead&&<button type="button" onClick={onRead} className="w-full flex items-center gap-4 px-5 h-[52px] text-[14.5px] text-left active:bg-white/[.08]"><MailCheck size={20} className="text-white/60"/>Mark as read</button>}</div></div></div>}
