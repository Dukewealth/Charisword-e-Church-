// Direct messages between members (v28): bubbles with ticks (sent / delivered / seen), typing + online/last seen,
// replies, photos, reactions, edit/delete-for-everyone, search, older history, status replies, block and report.
import {useEffect,useRef,useState,useCallback,useMemo} from 'react';import {api} from './chatapi.js';import {Avatar} from './Photo.jsx';
import {Rich,Photo,Lightbox,Quote,Reacts,MsgMenu,Composer,JumpBtn,SearchPanel,useOutbox,useGestures,SwipeHint,withSeps,DaySep,Svg,IC,hm,Ticks,lastSeen,copyText,flashMsg,ytId,YtCard,Dots,toggleLocal} from './chatkit.jsx';import {BGS,FONTS} from './Status.jsx';
export const Flag=({c='w-3.5 h-3.5'})=><svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>;
export function useDmList(ok){const [list,setList]=useState([]);const t=useRef(0);
 const refresh=useCallback(async()=>{if(!ok)return;try{const r=await api('dml',{body:{}});setList(r.dms||[])}catch(e){}},[ok]);
 useEffect(()=>{if(!ok){setList([]);return}refresh();t.current=setInterval(()=>{if(document.visibilityState==='visible')refresh()},5000);return()=>clearInterval(t.current)},[ok,refresh]);
 return {list,refresh}}
export function Report({r,close,done}){const [reason,setReason]=useState('spam');const [note,setNote]=useState('');const [busy,setBusy]=useState(false);const [e,setE]=useState('');
 const go=async()=>{setBusy(true);setE('');try{await api('report',{body:{peer:r.peer.uid,reason,note,...(r.id?{id:r.id}:{}),...(r.ch?{ch:r.ch}:{})}});done('Thanks — a moderator will review your report.');close()}catch(x){setE(x.message);setBusy(false)}};
 return <div className="fixed inset-0 z-[70] bg-black/70 grid place-items-center p-4" onClick={close}><div role="dialog" aria-label="Report" onClick={x=>x.stopPropagation()} className="report-modal w-full max-w-[360px] rounded-2xl bg-[#1c1d21] ring-1 ring-white/10 p-5 fade">
  <div className="text-[14px] font-semibold">Report {r.peer.name}</div><p className="mt-1 text-[11px] text-white/50">{r.id?'This message will be shared with moderators.':'Moderators will see your report. Your private messages stay private.'}</p>
  <div className="mt-3 grid grid-cols-2 gap-1.5">{[['spam','Spam'],['harassment','Harassment'],['inappropriate','Inappropriate'],['other','Other']].map(([k,l])=><button key={k} onClick={()=>setReason(k)} className={`h-9 rounded-lg text-[11.5px] ${reason===k?'grad text-black font-semibold':'bg-white/[.06] text-white/70'}`}>{l}</button>)}</div>
  <textarea value={note} onChange={x=>setNote(x.target.value)} maxLength={300} rows={3} placeholder="Anything else? (optional)" className="mt-3 w-full rounded-xl bg-white/[.06] ring-1 ring-white/10 focus:ring-brand/60 outline-none p-3 text-[12px] resize-none"/>
  {e&&<div className="mt-2 text-[11px] text-brand">{e}</div>}
  <div className="mt-3 flex justify-end gap-2"><button onClick={close} className="h-9 px-4 rounded-lg bg-white/[.06] text-[12px]">Cancel</button><button disabled={busy} onClick={go} className="h-9 px-4 rounded-lg grad text-black font-semibold text-[12px] disabled:opacity-50">Send report</button></div></div></div>}
const tick=(m,rc)=>m.ts<=(rc?.s||0)?'seen':m.ts<=(rc?.d||0)?'delivered':'sent';
function StatusQuote({sq,mine}){return <div className={`status-quote flex items-stretch gap-2 rounded-lg mb-1 overflow-hidden ${mine?'bg-black/15':'bg-white/[.06]'}`}><span className={`w-[3px] shrink-0 ${mine?'bg-black/50':'bg-brand'}`}/><span className="min-w-0 flex-1 py-1 pr-1"><span className={`block text-[10.5px] font-semibold ${mine?'text-black/75':'text-brand'}`}>Status</span><span className={`block text-[11px] truncate ${mine?'text-black/65':'text-white/55'}`}>{sq.text||(sq.kind==='img'?'📷 Photo':'')}</span></span>
 {sq.img?<img src={`/api/img/${sq.img}`} alt="" className="w-10 h-12 object-cover shrink-0" onError={e=>{e.currentTarget.style.display='none'}}/>:<span className="w-10 h-12 shrink-0 grid place-items-center text-[7px] leading-tight text-white text-center p-1 overflow-hidden" style={{background:BGS[sq.bg]||BGS[0],fontFamily:FONTS[sq.font]?.f}}>{String(sq.text||'').slice(0,24)}</span>}</div>}
export default function Dm({peer,me,mobile,onBack,onSeen,onReport}){const [d,setD]=useState({messages:[],v:null,loaded:false});const [old,setOld]=useState([]);const [oldMore,setOldMore]=useState(null);const [lv,setLv]=useState({});const [err,setErr]=useState('');const [note,setNote]=useState('');
 const [reply,setReply]=useState(null);const [editing,setEditing]=useState(null);const [menu,setMenu]=useState(null);const [lb,setLb]=useState(null);const [search,setSearch]=useState(false);const [hl,setHl]=useState(null);const [more,setMore]=useState(false);const [stuck,setStuck]=useState(true);const [newN,setNewN]=useState(0);
 const box=useRef(null);const vr=useRef(null);const stick=useRef(true);const seen=useRef(onSeen);seen.current=onSeen;const cnt=useRef(0);
 const flash=useCallback(t=>{setNote(t);clearTimeout(flash.t);flash.t=setTimeout(()=>setNote(''),3500)},[]);
 const pull=useCallback(async(force)=>{try{const r=await api('dmget',{body:{peer:peer.uid,...(!force&&vr.current!=null?{v:String(vr.current)}:{})}});setErr('');setLv({rc:r.rc,typing:r.typing,pres:r.pres,iBlocked:r.iBlocked,theyBlocked:r.theyBlocked});
  if(r.same)return;vr.current=r.v;setD({...r,loaded:true});setMore(!!r.more);seen.current?.()}catch(e){setErr(e.message)}},[peer.uid]);
 useEffect(()=>{vr.current=null;pull(true);let t,dead=false;const loop=()=>{t=setTimeout(async()=>{if(document.visibilityState==='visible')await pull();if(!dead)loop()},1500)};loop();return()=>{dead=true;clearTimeout(t)}},[pull]);
 const ob=useOutbox(async it=>{const r=await api('dmsend',{body:{peer:peer.uid,text:it.text||'',cid:it.cid,...(it.reply?{reply:it.reply.id}:{}),...(it.img?{img:it.img.b64,w:String(it.img.w),h:String(it.img.h)}:{})}});pull(true);return r});
 useEffect(()=>{ob.reconcile(d.messages||[])},[d.messages]); // eslint-disable-line react-hooks/exhaustive-deps -- reconcile when the server list changes
 const all=useMemo(()=>{const ids=new Set((d.messages||[]).map(m=>m.id));return [...old.filter(m=>!ids.has(m.id)),...(d.messages||[])]},[d.messages,old]);
 useEffect(()=>{const b=box.current;const n=(d.messages||[]).length;if(b&&stick.current)b.scrollTop=b.scrollHeight;else if(cnt.current&&n>cnt.current)setNewN(x=>x+n-cnt.current);cnt.current=n},[d.messages]);
 useEffect(()=>{const b=box.current;if(b&&stick.current)b.scrollTop=b.scrollHeight},[ob.out.length,lv.typing]);
 const onScroll=e=>{const b=e.currentTarget;const s=b.scrollHeight-b.scrollTop-b.clientHeight<80;stick.current=s;setStuck(s);if(s)setNewN(0)};
 const toBottom=()=>{const b=box.current;if(!b)return;stick.current=true;setStuck(true);setNewN(0);b.scrollTo({top:b.scrollHeight,behavior:'smooth'})};
 const loadOlder=async()=>{const first=all[0];if(!first)return false;const b=box.current;const h0=b?.scrollHeight||0;try{const r=await api('dmget',{body:{peer:peer.uid,before:first.id}});stick.current=false;setStuck(false);setOld(o=>[...(r.messages||[]),...o]);setOldMore(!!r.more);requestAnimationFrame(()=>{if(b)b.scrollTop=b.scrollHeight-h0});return !!r.more}catch(e){flash('Could not load earlier messages');return false}};
 const jump=async(id,q)=>{setSearch(false);setHl(q||null);stick.current=false;setStuck(false);for(let i=0;i<12;i++){await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,60)));if(flashMsg(box.current,id))return;if(!(await loadOlder()))break}if(!flashMsg(box.current,id))flash('That message is too old to show here')};
 const react=async(m,e)=>{setD(x=>({...x,messages:x.messages.map(y=>y.id===m.id?{...y,r:toggleLocal(y.r,me.uid,e)}:y)}));try{await api('dmreact',{body:{peer:peer.uid,id:m.id,e}});pull(true)}catch(x){flash(x.message);pull(true)}};
 const edit=async t=>{const m=editing;try{await api('dmedit',{body:{peer:peer.uid,id:m.id,text:t}});pull(true)}catch(x){flash(x.message)}};
 const del=async m=>{if(!confirm('Delete this message for everyone?'))return;try{await api('dmunsend',{body:{peer:peer.uid,id:m.id}});pull(true)}catch(x){flash(x.message)}};
 const block=async()=>{const on=!lv.iBlocked;if(on&&!confirm(`Block ${peer.name}? They won’t be able to message you.`))return;try{await api('block',{body:{peer:peer.uid,on:on?'1':'0'}});flash(on?`${peer.name} is blocked`:`${peer.name} is unblocked`);pull(true)}catch(x){flash(x.message)}};
 const [kebab,setKebab]=useState(false);
 const p=d.peer||peer;const off=lv.iBlocked||lv.theyBlocked;
 const sub=lv.typing?<span className="text-brand inline-flex items-center gap-1">typing<Dots/></span>:lv.pres?.on?<span className="text-brand">online</span>:lv.pres?.seen?lastSeen(lv.pres.seen):'Direct message';
 const rows=withSeps([...all,...ob.out.map(o=>({...o,id:'o'+o.cid,uid:me.uid,pending:o.state,lpImg:o.img?.url,img:null}))]);
 return <section className="dm-view flex-1 min-w-0 flex flex-col relative min-h-0">
  <header className="shrink-0 flex items-center gap-2.5 px-2 md:px-4 border-b border-white/[.06] bg-[#141518]/60 backdrop-blur" style={{paddingTop:mobile?'env(safe-area-inset-top)':undefined,height:mobile?'calc(60px + env(safe-area-inset-top))':48}}>
   {mobile&&<button onClick={onBack} aria-label="Back" className="conv-back w-10 h-10 grid place-items-center rounded-full hover:bg-white/10 -ml-1"><Svg d={IC.back} c="w-6 h-6" w={2}/></button>}
   <span className="relative shrink-0"><Avatar src={p.av} name={p.name} s={mobile?38:28}/>{lv.pres?.on&&<span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full grad ring-2 ring-[#141518]"/>}</span>
   <div className="min-w-0 leading-tight"><div className="font-semibold text-[13.5px] truncate">{p.name}</div><div className="dm-sub text-[10.5px] text-white/45 truncate">{sub}</div></div>
   <div className="ml-auto flex items-center gap-0.5 relative"><button onClick={()=>setSearch(true)} aria-label="Search messages" className="dm-search w-9 h-9 grid place-items-center rounded-full text-white/65 hover:text-white hover:bg-white/10"><Svg d={IC.search} c="w-[18px] h-[18px]"/></button>
    <button onClick={()=>setKebab(v=>!v)} aria-label="More" aria-expanded={kebab} className="dm-kebab w-9 h-9 grid place-items-center rounded-full text-white/65 hover:text-white hover:bg-white/10"><Svg d={IC.more} c="w-[18px] h-[18px]" w={2.6}/></button>
    {kebab&&<><div className="fixed inset-0 z-[7]" onClick={()=>setKebab(false)}/><div role="menu" className="absolute right-0 top-11 z-[8] w-48 rounded-xl bg-[#25262b] ring-1 ring-white/10 shadow-2xl py-1 fade">
     <button onClick={()=>{setKebab(false);block()}} className="dm-block w-full flex items-center gap-3 px-3.5 h-10 text-[12.5px] hover:bg-white/[.06]"><Svg d={IC.block}/>{lv.iBlocked?'Unblock':'Block'} {p.name.split(' ')[0]}</button>
     <button onClick={()=>{setKebab(false);onReport({peer:p})}} className="dm-report w-full flex items-center gap-3 px-3.5 h-10 text-[12.5px] text-red-400 hover:bg-white/[.06]"><Flag c="w-4 h-4"/>Report</button></div></>}</div></header>
  <div ref={box} onScroll={onScroll} className="dm-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden noscroll px-2.5 md:px-4 py-3 overscroll-contain">
   <div className="text-center pb-3 pt-2"><div className="inline-block"><Avatar src={p.av} name={p.name} s={64}/></div><div className="mt-2 text-[14px] font-semibold">{p.name}</div><div className="text-[10.5px] text-white/40">🔒 Only you and {p.name} can see this conversation.</div></div>
   {(oldMore??more)&&<div className="text-center my-2"><button onClick={loadOlder} className="load-older text-[11px] px-3 h-7 rounded-full bg-white/[.06] hover:bg-white/[.1] text-white/70">Load earlier messages</button></div>}
   {!d.loaded&&!err&&<div className="flex justify-center mt-6"><span className="w-6 h-6 rounded-full border-2 border-white/20 border-t-brand animate-spin"/></div>}
   {rows.map((m,k)=>{if(m.sep)return <DaySep key={m.key} ts={m.ts}/>;const nx=rows[k+1];const tail=!nx||nx.sep||nx.uid!==m.uid;return <Bubble key={m.id} m={m} mine={m.uid===me.uid} tail={tail} me={me} rc={lv.rc} hl={hl} off={off}
    onReply={()=>{setEditing(null);setReply({...m,name:m.uid===me.uid?'You':p.name})}} onMenu={()=>setMenu(m)} onReact={e=>react(m,e)} onQuote={id=>jump(id)} onPhoto={setLb} onRetry={()=>ob.retry(ob.out.find(o=>'o'+o.cid===m.id))} onDrop={()=>ob.drop(m.cid)}/>})}
   {lv.typing&&!off&&<div className="dm-typing flex mt-1 fade"><div className="rounded-2xl rounded-bl-md bg-white/[.07] px-3.5 py-2.5"><Dots/></div></div>}
  </div>
  <JumpBtn show={!stuck} n={newN} onClick={toBottom}/>
  {(err||note)&&<div role="status" className="mx-4 mb-2 text-[11px] rounded-lg px-3 py-2 bg-brand/[.12]">{note||err}</div>}
  {off?<div className="dm-off mx-3 mb-3 h-11 rounded-2xl bg-white/[.04] ring-1 ring-white/[.06] grid place-items-center text-[11.5px] text-white/50" style={{marginBottom:'max(12px,env(safe-area-inset-bottom))'}}>{lv.iBlocked?<span>You blocked {p.name}. <button onClick={block} className="underline text-white/80">Unblock</button></span>:'You can’t message this member'}</div>
  :<Composer inputClass="dm-input" sendClass="dm-send" placeholder={`Message ${p.name}`} reply={reply} clearReply={()=>setReply(null)} editing={editing} clearEdit={()=>setEditing(null)}
   onSend={x=>{stick.current=true;setStuck(true);const rp=reply;setReply(null);ob.send({...x,reply:rp}).catch(e=>flash(e.message))}} onEdit={edit} onTyping={on=>api('typing',{body:{peer:peer.uid,on:on?'1':'0'}}).catch(()=>{})} say={flash}/>}
  {menu&&<MsgMenu m={menu} me={me.uid} onClose={()=>setMenu(null)} onReact={off?null:e=>react(menu,e)} onReply={off?null:()=>setReply({...menu,name:menu.uid===me.uid?'You':p.name})} onCopy={async()=>flash(await copyText(menu.text)?'Copied':'Could not copy')}
   onEdit={()=>{setReply(null);setEditing(menu)}} onDelete={()=>del(menu)} onReport={()=>onReport({peer:p,id:menu.id})}/>}
  {search&&<SearchPanel label={`chat with ${p.name}`} run={q=>api('dmsearch',{body:{peer:peer.uid,q}}).then(j=>j.results||[])} onJump={jump} onClose={()=>setSearch(false)}/>}
  {lb&&<Lightbox src={lb} onClose={()=>setLb(null)}/>}
 </section>}
function Bubble({m,mine,tail,me,rc,hl,off,onReply,onMenu,onReact,onQuote,onPhoto,onRetry,onDrop}){const can=!off&&!m.gone&&!m.pending;const g=useGestures({onReply:can?onReply:null,onMenu:!m.pending&&!m.gone?onMenu:null});const yt=!m.gone&&ytId(m.text);const imgOnly=(m.img||m.lpImg)&&!m.text;
 return <div className={`dm-msg msg-in group relative flex ${mine?'justify-end':'justify-start'} ${tail?'mb-2':'mb-0.5'}`} data-id={m.id} {...g.h}>
  <SwipeHint dx={g.dx}/>
  <div className={`relative max-w-[80%] md:max-w-[70%] flex flex-col ${mine?'items-end':'items-start'}`} style={{transform:g.dx?`translateX(${g.dx}px)`:undefined,transition:g.dx?'none':'transform .2s'}}>
   <div className={`bubble relative rounded-2xl ${imgOnly?'p-1':'px-3 py-1.5'} text-[13px] leading-relaxed ${mine?`grad text-black ${tail?'rounded-br-md':''}`:`bg-[#25262b] text-white/90 ${tail?'rounded-bl-md':''}`} ${m.pending==='sending'?'opacity-75':''}`}>
    {m.sq&&<StatusQuote sq={m.sq} mine={mine}/>}{m.reply&&<Quote q={m.reply} mine={mine} onClick={onQuote}/>}
    {m.gone?<span className={`gone-msg italic text-[12px] inline-flex items-center gap-1.5 ${mine?'text-black/60':'text-white/45'}`}><Svg d={IC.block} c="w-3.5 h-3.5"/>{mine?'You deleted this message':'This message was deleted'}</span>
    :<>{(m.img||m.lpImg)&&<Photo img={m.img} src={m.lpImg} onOpen={onPhoto} max={240}/>}{m.text&&<span className={`whitespace-pre-wrap break-words ${imgOnly?'':''}`}><Rich t={m.text} hl={hl}/></span>}{yt&&<YtCard v={yt} dark={mine}/>}</>}
    <span className={`meta float-right ml-2 mt-1.5 -mb-0.5 inline-flex items-center gap-1 text-[9.5px] ${imgOnly?'absolute right-2.5 bottom-2 px-1.5 rounded-full bg-black/50 text-white':mine?'text-black/55':'text-white/35'}`}>{m.ed&&!m.gone?'edited · ':''}{hm(m.ts)}{mine&&!m.gone&&<Ticks s={m.pending||tick(m,rc)}/>}</span></div>
   {m.pending==='failed'&&<div className="send-failed text-[10.5px] text-red-400 flex items-center gap-2 mt-0.5">Not sent{m.err?` — ${m.err}`:''}<button type="button" onClick={onRetry} className="retry underline text-white/80">Retry</button><button type="button" onClick={onDrop} className="underline text-white/50">Discard</button></div>}
   {!m.gone&&<Reacts r={m.r} me={me.uid} mine={mine} onToggle={off?null:onReact}/>}
   {can&&<div className={`hidden md:group-hover:flex absolute top-1 ${mine?'right-full mr-1.5':'left-full ml-1.5'} gap-0.5`}><button aria-label="Reply" onClick={onReply} className="w-7 h-7 rounded-full bg-[#2a2b30] ring-1 ring-white/10 grid place-items-center text-white/70 hover:text-white"><Svg d={IC.reply} c="w-3.5 h-3.5"/></button><button aria-label="More actions" onClick={onMenu} className="msg-more w-7 h-7 rounded-full bg-[#2a2b30] ring-1 ring-white/10 grid place-items-center text-white/70 hover:text-white"><Svg d={IC.smile} c="w-3.5 h-3.5"/></button></div>}
  </div>
 </div>}
