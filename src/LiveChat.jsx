// Live-stream chat (v33): the app's own chat (same server moderation + rate limits as Brethren channels), one room per
// live video ('live-<videoId>'). The video always gets the full frame: chat lives behind a glass FAB (bottom-right) and
// opens as a floating glass panel that auto-hides after ~6 s idle (never while typing). While hidden, other people's
// messages rise as ephemeral bubbles at the bottom-left (max 3, ~5 s each), emoji-only messages float up by the FAB.
import {useEffect,useRef,useState,useCallback} from 'react';import {MessageCircleMore,X,SendHorizontal,Eye} from 'lucide-react';
import {api} from './chatapi.js';import {useProfile} from './profile.js';import {Rich,rid} from './chatkit.jsx';import {Avatar} from './Photo.jsx';
const YTI=()=><svg viewBox="0 0 24 24" className="lc-yt" role="img" aria-label="from YouTube"><path fill="#ff0033" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8z"/><path fill="#fff" d="M9.75 15.3 15.5 12 9.75 8.7z"/></svg>;
const YT_EVERY=8000;
const QUICK=['🙏','🔥','❤️','🙌','👏','😭'];const IDLE=6000,BUBBLE=5200,MAXB=3;
const EMOJI_ONLY=/^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,12}$/u;
const nameHue=s=>{let h=0;for(const c of String(s||''))h=(h*31+c.codePointAt(0))%360;return h};
const fmtN=n=>n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=1e4?Math.round(n/1e3)+'K':n>=1e3?(n/1e3).toFixed(1).replace(/\.0$/,'')+'K':String(n);
// Viewer count comes from /api/live (server/KV-cached + CDN-cached; no per-client YouTube quota).
export function useViewers(on){const [n,setN]=useState(null);useEffect(()=>{if(!on)return;let dead=false;
 const f=async()=>{if(document.hidden)return;try{const r=await (await fetch('/api/live',{cache:'no-store'})).json();if(!dead&&r?.live&&r.concurrentViewers!=null)setN(+r.concurrentViewers)}catch(e){}};
 f();const t=setInterval(f,45000);return()=>{dead=true;clearInterval(t)}},[on]);return n}
export const Watching=({n,className=''})=>n==null?null:<span className={`lv-watch inline-flex items-center gap-1 tabular-nums ${className}`} aria-label={`${n} watching on YouTube`}><Eye className="w-3.5 h-3.5" strokeWidth={2}/>{fmtN(n)} watching</span>;
const nameOf=(m,me)=>m.uid===me?'You':m.name||'Guest';
const nameEl=(m,me,cls,c)=><span className={cls} style={{color:c}}>{m.yt&&<YTI/>}{nameOf(m,me)}</span>;
export default function LiveChat({videoId,viewers,onJoin,ctl=true}){const ch='live-'+videoId;const p=useProfile();
 const [msgs,setMsgs]=useState([]);const [yt,setYt]=useState([]);const ytSeen=useRef(new Set());const ytFirst=useRef(true);const [text,setText]=useState('');const [err,setErr]=useState('');const [closed,setClosed]=useState(false);
 const [open,setOpen0]=useState(false);const [unread,setUnread]=useState(0);const [pulse,setPulse]=useState(0);const [bubbles,setBubbles]=useState([]);const [floats,setFloats]=useState([]);
 const v=useRef(null);const box=useRef();const inp=useRef();const stick=useRef(true);const seen=useRef(new Set());const first=useRef(true);const openR=useRef(false);const idle=useRef();const focus=useRef(false);const textR=useRef('');textR.current=text;
 const setOpen=o=>{openR.current=o;setOpen0(o);if(o){setUnread(0);setBubbles([])}};
 const bump=useCallback(()=>{clearTimeout(idle.current);idle.current=setTimeout(()=>{if(!focus.current&&!textR.current.trim()){openR.current=false;setOpen0(false)}else bump()},IDLE)},[]);
 useEffect(()=>()=>clearTimeout(idle.current),[]);
 useEffect(()=>{const f=()=>{setOpen(true);bump()};addEventListener('cw-chat-open',f);return()=>removeEventListener('cw-chat-open',f)},[bump]);
 const float=useCallback(e=>{const k=Math.random().toString(36).slice(2);setFloats(f=>[...f.slice(-10),{k,e,x:Math.random()*60}]);setTimeout(()=>setFloats(f=>f.filter(x=>x.k!==k)),2700)},[]);
 const bubble=useCallback(m=>{const k=m.id;setBubbles(b=>[...b.filter(x=>x.k!==k),{k,m}].slice(-MAXB));setTimeout(()=>setBubbles(b=>b.filter(x=>x.k!==k)),BUBBLE)},[]);
 const pull=useCallback(async()=>{try{const r=await api('state',{ch,v:v.current});if(r.same)return;v.current=r.v;const list=(r.messages||[]).filter(m=>!m.hidden||m.uid===p.uid);
  if(!first.current){const fresh=list.filter(m=>!seen.current.has(m.id)&&m.uid!==p.uid&&!m.hidden);let n=0;
   fresh.forEach(m=>{const t=String(m.text||'').trim();if(EMOJI_ONLY.test(t))float(t.slice(0,8));if(!openR.current){n++;if(!EMOJI_ONLY.test(t))bubble(m)}});
   if(n){setUnread(u=>u+n);setPulse(x=>x+1)}}
  first.current=false;list.forEach(m=>seen.current.add(m.id));
  setMsgs(o=>{const pend=o.filter(m=>m.pending&&!list.some(x=>x.cid===m.cid));return [...list,...pend].slice(-150)})}catch(e){}},[ch,p.uid,float,bubble]);
 useEffect(()=>{v.current=null;first.current=true;seen.current=new Set();setMsgs([]);setUnread(0);setBubbles([]);pull();const t=setInterval(()=>{if(!document.hidden)pull()},2500);return()=>clearInterval(t)},[pull]);
 // v33.1: read-only YouTube live chat (server-side shared fetch, see api/_ytchat.js), merged in with a YouTube badge
 const pullYt=useCallback(async()=>{try{const r=await api('yt',{ch,get:true});const list=(r.items||[]).map(x=>({...x,uid:'yt:'+x.name,yt:true}));
  if(!ytFirst.current){let n=0;list.filter(m=>!ytSeen.current.has(m.id)).slice(-4).forEach(m=>{const t=String(m.text||'').trim();if(EMOJI_ONLY.test(t))float(t.slice(0,8));if(!openR.current){n++;if(!EMOJI_ONLY.test(t))bubble(m)}});if(n){setUnread(u=>u+n);setPulse(x=>x+1)}}
  ytFirst.current=false;list.forEach(m=>ytSeen.current.add(m.id));setYt(o=>{const ids=new Set(o.map(m=>m.id));const add=list.filter(m=>!ids.has(m.id));return add.length?[...o,...add].slice(-100):o})}catch(e){}},[ch,float,bubble]);
 useEffect(()=>{ytSeen.current=new Set();ytFirst.current=true;setYt([]);pullYt();const t=setInterval(()=>{if(!document.hidden)pullYt()},YT_EVERY);return()=>clearInterval(t)},[pullYt]);
 const all=yt.length?[...msgs,...yt].sort((a,b)=>(a.pending?1:0)-(b.pending?1:0)||(a.ts||0)-(b.ts||0)).slice(-180):msgs;
 useEffect(()=>{const b=box.current;if(b&&stick.current)b.scrollTop=b.scrollHeight},[msgs,yt,open]);
 // wheel fallback: some Chromium builds don't wheel-scroll this list inside the locked player layer — nudge it manually if native scroll didn't move
 const wheel=e=>{bump();const b=e.currentTarget,st=b.scrollTop,d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?b.clientHeight:1);setTimeout(()=>{if(b.scrollTop===st)b.scrollTop=st+d},60)};
 const send=async t=>{t=String(t||'').trim();if(!t)return;setErr('');bump();const cid=rid();const mine={id:'p'+cid,cid,uid:p.uid,name:p.name,av:p.av,text:t,ts:Date.now(),pending:true};stick.current=true;setMsgs(o=>[...o,mine]);if(EMOJI_ONLY.test(t))float(t.slice(0,8));
  try{const mir=ytp.connected&&ytp.on;const r=await api('send',{body:{ch,text:t,cid,...(mir?{yt:'1'}:{})}});if(r.mod)setErr(r.message?.why?`Hidden: ${r.message.why}`:'Message hidden by moderation');
   if(mir&&r.yt&&r.yt!=='ok')ytSay(r.yt==='quota'?'Sent in the app only — YouTube’s daily posting limit is reached.':r.yt==='slow'?'Sent in the app only — posting to YouTube too fast.':r.yt==='off'?'Sent in the app only — reconnect YouTube to post there.':'Sent in the app only — YouTube didn’t accept it.');if(r.yt==='off')ytRefresh();v.current=null;pull()}
  catch(e){setMsgs(o=>o.filter(m=>m.cid!==cid));if(e.data?.closed)setClosed(true);setErr(e.message||'Could not send')}};
 const submit=e=>{e.preventDefault();const t=text;setText('');send(t)};
 const can=p.joined&&p.name&&p.st!=='pending'&&p.st!=='banned';
 // v34: optional Connect YouTube (mirror my messages to the YouTube live chat). Hidden unless the server has OAuth set up.
 const [ytp,setYtp]=useState({enabled:false,connected:false,name:null,on:localStorage.getItem('cw-yt-mirror')!=='0'});const [ytNote,setYtNote]=useState('');const ytT=useRef();
 const ytSay=m=>{setYtNote(m);clearTimeout(ytT.current);ytT.current=setTimeout(()=>setYtNote(''),6000)};
 const ytRefresh=useCallback(async()=>{try{const i=await fetch('/api/chat?a=info',{cache:'no-store'}).then(r=>r.json());if(!i.ytpost){setYtp(x=>({...x,enabled:false}));return}const st=await api('ytstat',{body:{}});setYtp(x=>({...x,enabled:!!st.enabled,connected:!!st.connected,name:st.name}))}catch(e){}},[]);
 useEffect(()=>{if(open&&can)ytRefresh()},[open,can,ytRefresh]);
 useEffect(()=>{const f=e=>{if(e.origin===location.origin&&e.data?.cw==='ytc'){ytRefresh();if(e.data.s!=='ok')ytSay(e.data.s==='denied'?'YouTube connection was cancelled.':e.data.s==='nochannel'?'That Google account has no YouTube channel.':'Couldn’t connect YouTube — try again.')}};addEventListener('message',f);return()=>{removeEventListener('message',f);clearTimeout(ytT.current)}},[ytRefresh]);
 const ytConnect=async()=>{bump();try{const r=await api('ytstart',{body:{}});const w=window.open(r.url,'cwyt','popup,width=520,height=700');if(!w)location.href=r.url}catch(e){ytSay(e.message||'Couldn’t start YouTube sign-in')}};
 const ytOff=async()=>{bump();try{await api('ytoff',{body:{}});setYtp(x=>({...x,connected:false,name:null}));ytSay('YouTube disconnected.')}catch(e){ytSay(e.message)}};
 const ytToggle=()=>{bump();setYtp(x=>{const on=!x.on;try{localStorage.setItem('cw-yt-mirror',on?'1':'0')}catch(e){}return {...x,on}})};
 const show=()=>{setOpen(true);bump();setTimeout(()=>{if(can&&matchMedia('(pointer:fine)').matches)inp.current?.focus({preventScroll:true})},60)};
 const hide=()=>{clearTimeout(idle.current);inp.current?.blur();setOpen(false)};
 useEffect(()=>{if(!open)return;const k=e=>{if(e.key==='Escape')hide()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[open]); // eslint-disable-line react-hooks/exhaustive-deps
 const ub=unread>99?'99+':String(unread);
 return <div className={`lc-layer ${ctl?'lc-ctl':''} ${open?'lc-open':''}`} data-open={open?'1':'0'}>
  {/* ephemeral bubbles (hidden-chat state) */}
  <div className="lc-bubbles" aria-live="polite" aria-label="New live chat messages">{!open&&bubbles.map(({k,m})=><button type="button" key={k} onClick={show} className="lc-bubble">
   <Avatar src={m.av} name={m.name} s={28}/><span className="min-w-0 text-left">{nameEl(m,p.uid,'lc-bname',`hsl(${nameHue(m.uid)} 85% 78%)`)}<span className="lc-btext"><Rich t={m.text}/></span></span></button>)}</div>
  <div className="lc-floats" aria-hidden="true">{floats.map(f=><span key={f.k} className="lc-float" style={{right:f.x+'%'}}>{f.e}</span>)}</div>
  {/* FAB */}
  {!open&&<button type="button" onClick={show} className="lc-fab" aria-label={unread?`Open live chat, ${unread} new message${unread===1?'':'s'}`:'Open live chat'} title="Live chat">
   {pulse>0&&<span key={pulse} className="lc-pulse" aria-hidden="true"/>}<MessageCircleMore className="w-[22px] h-[22px]" strokeWidth={1.9}/>{unread>0&&<span key={ub} className="lc-fab-badge" aria-hidden="true">{ub}</span>}</button>}
  {/* panel */}
  {open&&<section className="live-chat lc-panel" aria-label="Live chat" onPointerDown={bump} onKeyDown={bump}>
   <header className="lc-head">
    <span className="lc-title"><span className="lc-dot"/>Live chat</span><Watching n={viewers} className="text-[11.5px] text-white/60"/>
    <button type="button" onClick={hide} aria-label="Hide chat" title="Hide chat" className="lc-hide lc-icon ml-auto"><X className="w-[18px] h-[18px]" strokeWidth={2.2}/></button></header>
   {can&&ytp.enabled&&<div className="lc-ytbar">{ytp.connected?<><button type="button" role="switch" aria-checked={ytp.on} onClick={ytToggle} className={`lc-switch ${ytp.on?'on':''}`} aria-label="Also post my messages on YouTube"><i/></button><span className="min-w-0 truncate"><YTI/>{ytp.on?<>Posting on YouTube as <b>{ytp.name}</b></>:'YouTube posting paused'}</span><button type="button" className="lc-ytlink" onClick={ytOff}>Disconnect</button></>
    :<><span className="min-w-0 truncate"><YTI/>Also show your messages on YouTube</span><button type="button" className="lc-ytlink" onClick={ytConnect}>Connect</button></>}</div>}
   <div ref={box} onScroll={e=>{const b=e.currentTarget;stick.current=b.scrollHeight-b.scrollTop-b.clientHeight<60;bump()}} onWheel={wheel} data-scroll="" className="lc-list noscroll" role="log" aria-live="polite">
    {!all.length&&<div className="lc-empty"><div className="text-[26px]">🙌</div><div className="mt-1 text-[13.5px] font-semibold">Welcome to the live chat</div><div className="mt-0.5 text-[12px] text-white/55">Say hello, share a prayer point or tap a reaction.</div></div>}
    {all.map(m=>{const e=EMOJI_ONLY.test(m.text||'');return <div key={m.id} className={`lc-msg ${m.pending?'opacity-60':''} ${m.yt?'lc-msg-yt':''}`}><Avatar src={m.av} name={m.name} s={24}/>
     <div className="min-w-0">{nameEl(m,p.uid,'lc-name',m.bot?'#ffb000':`hsl(${nameHue(m.uid)} 80% 76%)`)}{m.hidden?<i className="text-white/45">hidden ({m.why})</i>:<span className={e?'lc-emo':'lc-text'}><Rich t={m.text}/></span>}</div></div>})}
   </div>
   {ytNote&&<div className="lc-ytnote" role="status">{ytNote}</div>}
   <footer className="lc-foot">
    {closed?<div className="text-center text-[12px] text-white/55 py-2">The stream has ended — chat is closed.</div>:!can?<button type="button" onClick={onJoin} className="lc-join">{p.st==='pending'?'Waiting for approval to chat':'Join Brethren to chat'}</button>:<>
    <div className="lc-quick" role="group" aria-label="Quick reactions">{QUICK.map(e=><button key={e} type="button" onClick={()=>send(e)} aria-label={`React ${e}`} className="lc-react">{e}</button>)}</div>
    <form onSubmit={submit} className="lc-form"><input ref={inp} value={text} onChange={e=>{setText(e.target.value);bump()}} onFocus={()=>{focus.current=true;clearTimeout(idle.current)}} onBlur={()=>{focus.current=false;bump()}} maxLength={300} placeholder="Add a comment…" aria-label="Chat message" enterKeyHint="send" className="lc-input"/>
     <button type="submit" disabled={!text.trim()} aria-label="Send" className="lc-send"><SendHorizontal className="w-[18px] h-[18px]" strokeWidth={2.2}/></button></form></>}
    {err&&<div role="alert" className="lc-err">{err}</div>}
   </footer></section>}
 </div>}
