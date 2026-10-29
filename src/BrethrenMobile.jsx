// v30: Brethren on mobile, styled like WhatsApp on the latest iOS: large titles that collapse into a blurred nav bar,
// bottom tab bar (Updates · Calls · Channels · Chats · Settings), inset grouped lists, swipe actions in iOS colours,
// long-press context menus and action sheets.
import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,Plus,Ellipsis,Pin,PinOff,BellOff,Bell,Archive,ArchiveRestore,X,CheckCheck,Lock,Phone,Video,Settings,Palette,Camera,CircleDashed,MailCheck,PhoneCall,MessageCircle,Users,SunMoon,Image as ImageIcon,Church,Sprout,Clapperboard,Radio,House} from 'lucide-react';
import {usePresence} from './presence.js';import {Avatar,usePhoto} from './Photo.jsx';import {idTs,markRead} from './chatkit.jsx';import {startCall} from './Call.jsx';
import {chName,ChIcon,getPins,savePins,getMuted,getArch,saveSet,shortWhen,buzz,RowSkel,CallList,IosMenu,IosBack,Cell} from './brkit.jsx';
import {APPEARS} from './brtheme.js';
const TABS=[['updates','Updates',CircleDashed],['calls','Calls',Phone],['channels','Channels',Users],['chats','Chats',MessageCircle],['settings','Settings',Settings]];
const nav=n=>window.dispatchEvent(new CustomEvent('cw-nav',{detail:n}));
export default function MobileHome({me={},look={},ok,pending,dms,dmsLoaded,chs,ro,unreadCh,show,openDm,onNew,onNewCall,onAddStatus,onTheme,flash,status}){
 const pres=usePresence();const on=useMemo(()=>new Set(pres.online.map(o=>o.uid)),[pres.online]);
 const [tab,setTab0]=useState(()=>{try{const t=sessionStorage.getItem('cw-bm-tab');return TABS.some(x=>x[0]===t)?t:'chats'}catch(e){return 'chats'}});
 const [q,setQ]=useState('');const [f,setF]=useState('all');const [pins,setPins]=useState(getPins);const [muted,setMuted]=useState(getMuted);const [arch,setArch]=useState(getArch);
 const [showArch,setShowArch]=useState(false);const [openKey,setOpenKey]=useState(null);const [sheet,setSheet]=useState(null);const [menu,setMenu]=useState(false);const [small,setSmall]=useState(false);const scroller=useRef();
 const setTab=t=>{if(t===tab){scroller.current?.scrollTo({top:0,behavior:'smooth'});return}buzz(6);setTab0(t);setOpenKey(null);setShowArch(false);setSmall(false);try{sessionStorage.setItem('cw-bm-tab',t)}catch(e){}scroller.current?.scrollTo({top:0})};
 const ph=usePhoto(t=>flash(t,/fail|over|could|please|too|must|not/i.test(t)));
 useEffect(()=>{document.documentElement.classList.add('ios-on');return()=>document.documentElement.classList.remove('ios-on')},[]);
 const pin=k=>{const has=pins.includes(k);const n=has?pins.filter(x=>x!==k):[k,...pins];if(n.length>3){flash('You can pin up to 3 chats',1);return}setPins(n);savePins(n);buzz(10);flash(has?'Chat unpinned':'Chat pinned')};
 const mute=k=>{const has=muted.includes(k);const n=has?muted.filter(x=>x!==k):[k,...muted];setMuted(n);saveSet('cw-mute',n);buzz(10);flash(has?'Notifications on':'Chat muted')};
 const archive=k=>{const has=arch.includes(k);const n=has?arch.filter(x=>x!==k):[k,...arch];setArch(n);saveSet('cw-arch',n);buzz(12);flash(has?'Chat unarchived':'Chat archived');if(has&&n.length===0)setShowArch(false)};
 const items=useMemo(()=>{const l=pres.chl||{};const c=chs.map(x=>{const p=l[x[0]];return {key:'ch:'+x[0],t:'ch',id:x[0],name:chName(x),desc:x[1],ts:p?.ts||0,who:p?.who,prev:p?p.text:x[1],unread:unreadCh(x[0])?1:0,ro:ro.includes(x[0])}});
  const d=(ok?dms:[]).map(x=>({key:'dm:'+x.uid,t:'dm',id:x.uid,d:x,name:x.name,ts:x.ts||0,prev:x.last||'',mine:!!x.mine,unread:x.unread||0}));
  const pi=k=>{const i=pins.indexOf(k);return i<0?99:i};return [...c,...d].sort((a,b)=>pi(a.key)-pi(b.key)||b.ts-a.ts)},[chs,ro,pres.chl,dms,ok,pins,unreadCh]);
 const qq=q.trim().toLowerCase();const match=x=>!qq||x.name.toLowerCase().includes(qq)||String(x.prev).toLowerCase().includes(qq);
 const fil=x=>f==='all'||(f==='unread'&&x.unread)||(f==='pinned'&&pins.includes(x.key))||(f==='dm'&&x.t==='dm');
 const live=items.filter(x=>!arch.includes(x.key)&&match(x));const archived=items.filter(x=>arch.includes(x.key));
 const list=(showArch?archived:live.filter(fil));
 const unreadN=items.filter(x=>x.unread&&!muted.includes(x.key)&&!arch.includes(x.key)).length;const chUnread=items.some(x=>x.t==='ch'&&x.unread&&!muted.includes(x.key));
 const go=x=>{if(openKey){setOpenKey(null);return}buzz(5);x.t==='ch'?show({t:'ch',id:x.id}):openDm(x.d)};
 const markAll=()=>{let n=0;for(const c of chs){const v=pres.chv?.[c[0]];if(v){markRead('ch:'+c[0],idTs(v));n++}}setMenu(false);flash(n?'Channels marked as read':'All caught up')};
 const acts=x=>[{k:'pin',label:pins.includes(x.key)?'Unpin':'Pin',I:pins.includes(x.key)?PinOff:Pin,run:()=>pin(x.key)},{k:'mute',label:muted.includes(x.key)?'Unmute':'Mute',I:muted.includes(x.key)?Bell:BellOff,run:()=>mute(x.key)},{k:'arch',label:arch.includes(x.key)?'Unarchive':'Archive',I:arch.includes(x.key)?ArchiveRestore:Archive,run:()=>archive(x.key)}];
 const row=x=><BmRow key={x.key} x={x} on={x.t==='dm'&&on.has(x.id)} pinned={pins.includes(x.key)} muted={muted.includes(x.key)} open={openKey===x.key} setOpen={setOpenKey} onTap={()=>go(x)} onLong={()=>{buzz(15);setOpenKey(null);setSheet(x)}} actions={acts(x)}/>;
 const lockedNote=<div className="bm-locked ios-group mx-4 my-3 px-4 py-3 flex items-center gap-3 text-[15px] ios-l2"><Lock size={18} className="text-[var(--tint)] shrink-0"/>{pending?'Chats and calls unlock once a moderator approves you.':'Join to message and call brethren.'}</div>;
 const title=showArch?'Archived':TABS.find(t=>t[0]===tab)[1];
 const RB=({label,onClick,cls,children,tint})=><button type="button" onClick={()=>{buzz(5);onClick()}} aria-label={label} className={`ios-nb ${tint?'ios-nb-tint':''} ${cls}`}>{children}</button>;
 const right=tab==='chats'&&!showArch?<>{ok&&<RB label="New status photo" cls="bm-cam" onClick={onAddStatus}><Camera size={19} strokeWidth={2}/></RB>}{ok&&<RB label="New chat" cls="new-chat" tint onClick={onNew}><Plus size={20} strokeWidth={2.6}/></RB>}</>
  :tab==='updates'&&ok?<RB label="New status" cls="bm-cam" onClick={onAddStatus}><Camera size={19} strokeWidth={2}/></RB>
  :tab==='calls'&&ok?<RB label="New call" cls="bm-new-call" tint onClick={onNewCall}><Plus size={20} strokeWidth={2.6}/></RB>:null;
 const left=showArch?<IosBack label="Back to chats" onClick={()=>setShowArch(false)}/>:tab==='chats'?<RB label="More options" cls="bm-menu-btn" onClick={()=>setMenu(v=>!v)}><Ellipsis size={20} strokeWidth={2.4}/></RB>
  :<button type="button" onClick={()=>nav('Home')} aria-label="Charisword home" className="bm-home ios-nb !bg-transparent"><img src="/logo-cut.webp" alt="" className="bm-logo w-7 h-7"/></button>;
 return <div className="bm-app ios-app fixed inset-0 z-30" data-tab={tab}>
  <header className={`ios-bar ${small?'ios-bar-on':''}`} style={{paddingTop:'env(safe-area-inset-top)'}}>
   <div className="h-11 px-3 flex items-center gap-2 relative"><div className="flex items-center gap-2 z-[1]">{left}</div>
    <div className={`ios-bar-title absolute inset-x-0 text-center pointer-events-none ${small?'opacity-100':'opacity-0'}`}>{title}</div>
    <div className="ml-auto flex items-center gap-2.5 z-[1]">{right}</div></div>{ph.input}</header>
  <div ref={scroller} className="bm-scroll ios-scroll" onScroll={e=>{const s=e.currentTarget.scrollTop>38;if(s!==small)setSmall(s);if(openKey)setOpenKey(null)}}>
   <h1 className="ios-large">{title}</h1>
   {tab==='chats'&&<div key={showArch?'arch':'chats'} className="bm-pane ios-pane">
    {!showArch&&<><div className="ios-search mx-4"><Search size={17} strokeWidth={2.2} className="ios-l2 shrink-0"/><input value={q} onChange={e=>setQ(e.target.value)} maxLength={40} placeholder="Search" aria-label="Search chats" className="chat-filter flex-1 min-w-0 bg-transparent outline-none"/>{q&&<button type="button" onClick={()=>setQ('')} aria-label="Clear search" className="ios-clear"><X size={11} strokeWidth={3}/></button>}</div>
     <div className="ios-chips flex gap-2 px-4 pt-3 pb-1 overflow-x-auto noscroll" role="tablist" aria-label="Filter chats">{[['all','All'],['unread',`Unread${unreadN?' '+unreadN:''}`],['pinned','Pinned'],['dm','Direct']].map(([k,l])=><button key={k} type="button" role="tab" aria-selected={f===k} onClick={()=>{buzz(5);setF(k)}} className={`ios-chip bm-tab-f-${k} ${f===k?'ios-chip-on':''}`}>{l}</button>)}</div>
     {!qq&&archived.length>0&&<button type="button" onClick={()=>{buzz(5);setShowArch(true)}} className="bm-arch-row ios-arch w-full flex items-center gap-4 pl-[26px] pr-4 h-[46px] text-left"><Archive size={20} className="ios-l2"/><span className="flex-1 font-semibold text-[16px]">Archived</span><span className="ios-l2 text-[15px]">{archived.length}</span></button>}</>}
    {showArch&&<p className="px-4 pb-2 text-[13px] ios-l2">These chats stay archived when new messages arrive. Swipe left to unarchive.</p>}
    <section className="bm-dms chat-list ios-list" aria-label="Chats">{list.map(row)}</section>
    {ok&&!dmsLoaded&&!showArch&&f!=='pinned'&&<RowSkel n={3}/>}
    {!list.length&&<div className="bm-empty text-center px-10 py-12"><div className="text-[17px] font-semibold">{showArch?'No archived chats':qq?'No results':f!=='all'?'Nothing here':'No chats yet'}</div><p className="mt-1 text-[15px] ios-l2">{qq?`No chats match “${q.trim()}”.`:f!=='all'?'Try another filter.':'Tap + to message a brother or sister.'}</p></div>}
    {!ok&&!showArch&&lockedNote}
    {!showArch&&!qq&&list.length>0&&<p className="ios-foot text-center mt-3 flex items-center justify-center gap-1.5"><Lock size={11}/>Your personal messages are private · swipe a chat for options</p>}
   </div>}
   {tab==='updates'&&<div key="updates" className="bm-pane ios-pane">
    <div className="ios-h2 px-4">Status</div>
    {ok&&status?<div className="bm-status">{status}</div>:lockedNote}
    <div className="ios-h2 px-4 mt-5">Channels</div>
    <div className="ios-group ios-list mx-4">{live.filter(x=>x.t==='ch').map(x=><button key={x.key} type="button" onClick={()=>go(x)} className="chan ios-urow w-full flex items-center gap-3 pl-3 text-left" data-key={x.key}><ChIcon id={x.id} s={46}/><span className="ios-cell-body min-w-0 flex-1 py-2.5 pr-3 flex-col !items-stretch"><span className="flex items-center gap-1.5"><span className="truncate text-[16px] font-semibold">{x.name}</span><span className={`ml-auto text-[13px] ${x.unread?'ios-tint':'ios-l2'}`}>{shortWhen(x.ts)}</span></span><span className="flex items-center gap-2"><span className="truncate text-[14px] ios-l2 flex-1">{x.ts?x.prev:x.desc}</span>{x.unread>0&&<span className="ch-dot ios-badge !min-w-[10px] !h-[10px] !p-0" aria-label="unread"/>}</span></span></button>)}</div>
   </div>}
   {tab==='channels'&&<div key="channels" className="bm-pane ios-pane">
    <div className="bm-community ios-group mx-4 p-4 flex items-center gap-3"><img src="/logo-cut.webp" alt="" className="w-[52px] h-[52px] rounded-[14px] bg-black/80 p-1.5"/><div className="min-w-0"><div className="text-[17px] font-semibold">Charisword e-Church</div><div className="text-[14px] ios-l2">Community · {chs.length} channels · {pres.online.length} online</div></div></div>
    <div className="ios-sect mx-4 mt-6">Channels</div>
    <div className="bm-channels ios-group ios-list mx-4">{live.filter(x=>x.t==='ch').map(x=><button key={x.key} type="button" onClick={()=>go(x)} onContextMenu={e=>{e.preventDefault();setSheet(x)}} className="chan bm-chcard ios-urow w-full flex items-center gap-3 pl-3 text-left" data-key={x.key}>
     <ChIcon id={x.id} s={40}/><span className="ios-cell-body min-w-0 flex-1 py-2.5 pr-3 flex-col !items-stretch"><span className="flex items-center gap-1.5"><span className={`truncate text-[16px] ${x.unread?'font-semibold':''}`}>{x.name}</span>{x.ro&&<Lock size={12} className="ios-l2 shrink-0" aria-label="read-only"/>}{muted.includes(x.key)&&<BellOff size={13} className="ios-l2 shrink-0" aria-label="muted"/>}<span className={`ml-auto shrink-0 text-[13px] ${x.unread?'ios-tint':'ios-l2'}`}>{shortWhen(x.ts)}</span></span>
      <span className="flex items-center gap-2"><span className="truncate text-[14px] ios-l2 flex-1">{x.ts?`${x.who?x.who+': ':''}${x.prev}`:x.desc}</span>{x.unread>0&&<span className={`ch-dot ios-badge !min-w-[10px] !h-[10px] !p-0 ${muted.includes(x.key)?'ios-badge-mute':''}`} aria-label="unread"/>}</span></span></button>)}</div>
    {!live.some(x=>x.t==='ch')&&<p className="text-center text-[15px] ios-l2 py-10">No channels yet.</p>}
    <p className="ios-foot mx-4">Channels are open to every member of the Brethren. Announcements is read-only.</p>
    <div className="ios-group ios-list mx-4 mt-6"><Cell icon={<MailCheck size={17}/>} bg="#30D158" label="Mark all as read" onClick={markAll} chevron={false}/></div></div>}
   {tab==='calls'&&<div key="calls" className="bm-pane ios-pane">{ok?<>
    <div className="ios-group ios-list mx-4"><Cell cls="bm-call-new" icon={<PhoneCall size={17}/>} bg="#30D158" label="New call" onClick={onNewCall}/></div>
    <div className="ios-h2 px-4 mt-5 mb-1.5">Recent</div><div className="ios-group ios-list ios-calls mx-4"><CallList openDm={openDm}/></div>
    <p className="ios-foot mx-4 flex items-center gap-1.5"><Lock size={11}/>Calls are end-to-end encrypted between you and the other person.</p></>:lockedNote}</div>}
   {tab==='settings'&&<div key="settings" className="bm-pane ios-pane bm-settings">
    <div className="ios-group mx-4"><button type="button" onClick={()=>ph.pick()} className="ios-profile w-full flex items-center gap-3 p-3 text-left"><Avatar src={me.av} name={me.name||'You'} s={60}/><span className="min-w-0 flex-1"><span className="block text-[20px] font-semibold truncate">{me.name||'You'}</span><span className="block text-[14px] ios-l2 truncate">{ok?'Brethren member':pending?'Waiting for approval':'Not joined yet'} · tap to change photo</span></span><span className="ios-nb"><Camera size={17}/></span></button></div>
    <div className="ios-group ios-list mx-4 mt-6">
     {ok&&<Cell cls="bm-set-status" icon={<CircleDashed size={17}/>} bg="#30D158" label="New status" onClick={onAddStatus}/>}
     {ok&&<Cell icon={<PhoneCall size={17}/>} bg="#0A84FF" label="New call" onClick={onNewCall}/>}
     <Cell cls="bm-set-arch" icon={<Archive size={17}/>} bg="#8E8E93" label="Archived chats" detail={arch.length||''} onClick={()=>{setTab0('chats');setShowArch(true);scroller.current?.scrollTo({top:0})}}/></div>
    <div className="ios-sect mx-4 mt-6">Chats</div>
    <div className="ios-group ios-list mx-4">
     <Cell cls="bm-set-appear" icon={<SunMoon size={17}/>} bg="#5E5CE6" label="Appearance" detail={APPEARS.find(a=>a.id===look.appear)?.name} onClick={onTheme}/>
     <Cell cls="bm-set-wall" icon={<Palette size={17}/>} bg="#FF9F0A" label="Chat wallpaper" detail={look.wall==='default'?'Default':look.wall?look.wall[0].toUpperCase()+look.wall.slice(1):''} onClick={onTheme}/>
     <Cell icon={<MailCheck size={17}/>} bg="#30D158" label="Mark channels as read" onClick={markAll} chevron={false}/>
     <Cell icon={<ImageIcon size={17}/>} bg="#FF375F" label="Profile photo" onClick={()=>ph.pick()}/></div>
    <div className="ios-sect mx-4 mt-6">Charisword</div>
    <div className="ios-group ios-list mx-4">
     <Cell icon={<House size={17}/>} bg="#FF9F0A" label="Home" onClick={()=>nav('Home')}/>
     <Cell icon={<Radio size={17}/>} bg="#FF453A" label="Live service" onClick={()=>nav('Live Service')}/>
     <Cell icon={<Church size={17}/>} bg="#BF5AF2" label="Services" onClick={()=>nav('Services')}/>
     <Cell icon={<Sprout size={17}/>} bg="#30D158" label="Grow" onClick={()=>nav('Grow')}/>
     <Cell icon={<Clapperboard size={17}/>} bg="#0A84FF" label="Movies" onClick={()=>nav('Movies')}/>
     <Cell cls="bm-app-settings" icon={<Settings size={17}/>} bg="#8E8E93" label="App settings" onClick={()=>nav('Settings')}/></div>
    <p className="ios-foot text-center mt-6">Charisword Brethren · from Charisword e-Church</p></div>}
  </div>
  <nav className="ios-tabbar" aria-label="Brethren sections" role="tablist" style={{paddingBottom:'max(6px,env(safe-area-inset-bottom))'}}>{TABS.map(([k,l,I])=>{const a=tab===k;return <button key={k} type="button" role="tab" aria-selected={a} onClick={()=>setTab(k)} className={`bm-tab bm-tab-${k} ios-tab ${a?'ios-tab-on':''}`}>
   <span className="relative"><I size={25} strokeWidth={a?2.3:1.8} fill={a&&k!=='settings'&&k!=='updates'?'currentColor':'none'} fillOpacity={a?.16:0}/>{k==='chats'&&unreadN>0&&<span className="bm-tab-n ios-tbadge">{unreadN>99?'99+':unreadN}</span>}{k==='channels'&&chUnread&&<span className="ios-tdot"/>}</span><span>{l}</span></button>})}</nav>
  {menu&&<><div className="fixed inset-0 z-[70]" onClick={()=>setMenu(false)}/><div role="menu" className="bm-menu ios-pull fixed left-3 top-[calc(50px+env(safe-area-inset-top))] z-[71] w-[250px] pop">
   {ok&&<MI I={CircleDashed} l="New status" run={()=>{setMenu(false);onAddStatus()}}/>}
   {ok&&<MI I={PhoneCall} l="New call" run={()=>{setMenu(false);onNewCall()}}/>}
   <MI I={CheckCheck} l="Read all" run={markAll}/>
   {arch.length>0&&<MI I={Archive} l={`Archived (${arch.length})`} run={()=>{setMenu(false);setShowArch(true)}}/>}
   <MI I={Palette} l="Wallpaper & appearance" run={()=>{setMenu(false);onTheme()}}/>
   <MI I={Camera} l="Profile photo" run={()=>{setMenu(false);ph.pick()}}/>
   <MI I={Settings} l="Settings" run={()=>{setMenu(false);setTab('settings')}}/></div></>}
  {sheet&&<IosMenu cls="chat-ctx" label={`${sheet.name} options`} onClose={()=>setSheet(null)}
   preview={<div className="ios-ctx-card flex items-center gap-3 p-3">{sheet.t==='ch'?<ChIcon id={sheet.id} s={48}/>:<Avatar src={sheet.d.av} name={sheet.d.name} s={48}/>}<div className="min-w-0"><div className="text-[17px] font-semibold truncate">{sheet.name}</div><div className="text-[14px] ios-l2 line-clamp-2">{sheet.t==='ch'?(sheet.ts?sheet.prev:sheet.desc):(sheet.prev||'Direct message')}</div></div></div>}
   items={[...acts(sheet).map(a=>({label:`${a.label}`,cls:a.k==='pin'?'ctx-pin':`ctx-${a.k}`,icon:<a.I size={19}/>,onClick:a.run})),
    sheet.t==='ch'&&{label:'Mark as read',icon:<MailCheck size={19}/>,onClick:()=>{const v=pres.chv?.[sheet.id];if(v)markRead('ch:'+sheet.id,idTs(v))}},
    sheet.t==='dm'&&{label:'Voice call',cls:'ctx-voice',icon:<Phone size={19}/>,onClick:()=>startCall(sheet.d,false)},
    sheet.t==='dm'&&{label:'Video call',cls:'ctx-video',icon:<Video size={19}/>,onClick:()=>startCall(sheet.d,true)},
    {label:'Open chat',icon:<MessageCircle size={19}/>,onClick:()=>go(sheet)}]}/>}
 </div>}
const MI=({I,l,run})=><button type="button" role="menuitem" onClick={run} className="ios-mi w-full"><span className="flex-1 text-left">{l}</span><I size={19} className="ios-mi-ic"/></button>;
const ACOL={pin:'#FF9F0A',mute:'#8E8E93',arch:'#0A84FF'};
// One chat row: drag left to reveal actions (snaps), tap to open, long-press / right-click for the context menu.
function BmRow({x,on,pinned,muted,open,setOpen,onTap,onLong,actions}){const W=actions.length*74;const [drag,setDrag]=useState(null);const g=useRef(null);const sup=useRef(false);const ch=x.t==='ch';
 const base=open?-W:0;const tx=drag??base;
 const down=e=>{if(e.button>0)return;sup.current=false;const s={x0:e.clientX,y0:e.clientY,base,lock:null,id:e.pointerId,hit:false};s.t=setTimeout(()=>{if(!s.lock){sup.current=true;s.lock='long';onLong()}},520);g.current=s};
 const move=e=>{const s=g.current;if(!s||s.lock==='long'||s.lock==='v')return;const dx=e.clientX-s.x0,dy=e.clientY-s.y0;if(!s.lock){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;clearTimeout(s.t);s.lock=Math.abs(dx)>Math.abs(dy)?'h':'v';if(s.lock==='h'){try{e.currentTarget.setPointerCapture(s.id)}catch(er){}}else return}
  const v=Math.max(-W-28,Math.min(0,s.base+dx));const past=v<-W/2.4;if(past!==s.hit){s.hit=past;buzz(8)}setDrag(v)};
 const up=()=>{const s=g.current;g.current=null;if(!s)return;clearTimeout(s.t);if(s.lock==='h'){sup.current=true;const v=drag??s.base;setDrag(null);setOpen(v<-W/2.4?x.key:null)}};
 const cancel=()=>{const s=g.current;g.current=null;if(s)clearTimeout(s.t);setDrag(null)};
 const prev=ch&&x.ts&&x.who?<><b className="font-normal ios-l1">{x.who}: </b>{x.prev}</>:x.prev;
 return <div className={`bm-row ios-row relative overflow-hidden ${open?'bm-row-open':''}`}>
  <div className="bm-acts absolute inset-y-0 right-0 flex" style={{width:W}} aria-hidden={!open}>{actions.map(a=><button key={a.k} type="button" tabIndex={open?0:-1} onClick={()=>{a.run();setOpen(null)}} className={`bm-act bm-act-${a.k} w-[74px] h-full flex flex-col items-center justify-center gap-1 text-[13px] text-white`} style={{background:ACOL[a.k]}}><a.I size={22} strokeWidth={2}/>{a.label}</button>)}</div>
  <button type="button" onClick={()=>{if(sup.current){sup.current=false;return}onTap()}} onContextMenu={e=>{e.preventDefault();onLong()}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
   className={`${ch?'chan':'dm-item'} bm-item ios-item relative w-full flex items-center gap-3 pl-4 text-left`} data-key={x.key} style={{transform:tx?`translateX(${tx}px)`:undefined,transition:drag==null?'transform .42s cubic-bezier(.32,.72,0,1)':'none',touchAction:'pan-y'}}>
   <span className="relative shrink-0 py-2.5">{ch?<ChIcon id={x.id} s={54}/>:<Avatar src={x.d.av} name={x.d.name} s={54}/>}{on&&<span className="bm-pres pres-dot absolute bottom-3 right-0 w-3.5 h-3.5 rounded-full" aria-label="online"/>}</span>
   <span className="ios-item-body min-w-0 flex-1 self-stretch flex flex-col justify-center pr-4 py-2.5"><span className="flex items-center gap-1.5"><span className="truncate text-[16.5px] font-semibold ios-l1">{x.name}</span>{x.ro&&<Lock size={12} className="ios-l2 shrink-0" aria-label="read-only"/>}<span className={`ml-auto shrink-0 text-[14px] ${x.unread&&!muted?'ios-tint':'ios-l2'}`}>{shortWhen(x.ts)}</span></span>
    <span className="flex items-start gap-1.5 mt-0.5">{x.mine&&<CheckCheck size={16} className="seen-tick shrink-0 mt-[2px]" aria-label="sent"/>}<span className="ios-prev line-clamp-2 text-[15px] leading-[1.25] ios-l2 flex-1 min-w-0">{prev||'\u00a0'}</span>
     <span className="flex items-center gap-1.5 shrink-0 pl-1 self-center">{muted&&<BellOff size={15} className="mute-ic ios-l2" aria-label="Muted"/>}{pinned&&<Pin size={15} className="pin-ic ios-l2 rotate-45" aria-label="Pinned"/>}
      {ch?x.unread>0&&<span className={`ch-dot ios-badge !min-w-[12px] !h-[12px] !p-0 ${muted?'ios-badge-mute':''}`} aria-label="unread"/>
      :x.unread>0&&<span className={`dm-badge ios-badge ${muted?'ios-badge-mute':''}`}>{x.unread>99?'99+':x.unread}</span>}</span></span></span></button></div>}
