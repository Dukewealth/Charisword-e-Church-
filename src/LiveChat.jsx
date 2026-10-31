// Live-stream chat (v32): the app's own chat (same server moderation + rate limits as Brethren channels), one room per
// live video ('live-<videoId>'). Docked beside the player (desktop/landscape), below it (phone portrait), or as a
// translucent collapsible overlay — never on top of the picture unless the viewer chooses overlay mode.
import {useEffect,useRef,useState,useCallback} from 'react';import {api} from './chatapi.js';import {useProfile} from './profile.js';import {Rich,rid} from './chatkit.jsx';
const QUICK=['🙏','🔥','❤️','🙌','👏','😭'];
const EMOJI_ONLY=/^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,12}$/u;
const nameHue=s=>{let h=0;for(const c of String(s||''))h=(h*31+c.codePointAt(0))%360;return h};
const fmtN=n=>n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=1e4?Math.round(n/1e3)+'K':n>=1e3?(n/1e3).toFixed(1).replace(/\.0$/,'')+'K':String(n);
// YouTube's concurrentViewers via /api/live (server-cached ~60s, CDN-cached; ~1 Data API call per minute in total).
export function useViewers(on){const [n,setN]=useState(null);useEffect(()=>{if(!on)return;let dead=false;
 const f=async()=>{if(document.hidden)return;try{const r=await (await fetch('/api/live',{cache:'no-store'})).json();if(!dead&&r?.live&&r.concurrentViewers!=null)setN(+r.concurrentViewers)}catch(e){}};
 f();const t=setInterval(f,45000);return()=>{dead=true;clearInterval(t)}},[on]);return n}
export const Watching=({n,className=''})=>n==null?null:<span className={`lv-watch inline-flex items-center gap-1 tabular-nums ${className}`} aria-label={`${n} watching on YouTube`}><svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>{fmtN(n)} watching</span>;
export default function LiveChat({videoId,mode,setMode,viewers,onJoin}){const ch='live-'+videoId;const p=useProfile();const [msgs,setMsgs]=useState([]);const [text,setText]=useState('');const [err,setErr]=useState('');const [closed,setClosed]=useState(false);const [floats,setFloats]=useState([]);
 const v=useRef(null);const box=useRef();const stick=useRef(true);const seen=useRef(new Set());const first=useRef(true);
 const float=useCallback(e=>{const k=Math.random().toString(36).slice(2);setFloats(f=>[...f.slice(-14),{k,e,x:10+Math.random()*60}]);setTimeout(()=>setFloats(f=>f.filter(x=>x.k!==k)),2600)},[]);
 const pull=useCallback(async()=>{try{const r=await api('state',{ch,v:v.current});if(r.same)return;v.current=r.v;const list=(r.messages||[]).filter(m=>!m.hidden||m.uid===p.uid);
  if(!first.current)list.forEach(m=>{if(!seen.current.has(m.id)&&m.uid!==p.uid&&EMOJI_ONLY.test(m.text||''))float(String(m.text).trim().slice(0,8))});first.current=false;list.forEach(m=>seen.current.add(m.id));
  setMsgs(o=>{const pend=o.filter(m=>m.pending&&!list.some(x=>x.cid===m.cid));return [...list,...pend].slice(-150)})}catch(e){}},[ch,p.uid,float]);
 useEffect(()=>{v.current=null;first.current=true;seen.current=new Set();setMsgs([]);pull();const t=setInterval(()=>{if(!document.hidden)pull()},2500);return()=>clearInterval(t)},[pull]);
 useEffect(()=>{const b=box.current;if(b&&stick.current)b.scrollTop=b.scrollHeight},[msgs,mode]);
 const send=async t=>{t=String(t||'').trim();if(!t)return;setErr('');const cid=rid();const mine={id:'p'+cid,cid,uid:p.uid,name:p.name,text:t,ts:Date.now(),pending:true};stick.current=true;setMsgs(o=>[...o,mine]);if(EMOJI_ONLY.test(t))float(t.slice(0,8));
  try{const r=await api('send',{body:{ch,text:t,cid}});if(r.mod)setErr(r.message?.why?`Hidden: ${r.message.why}`:'Message hidden by moderation');v.current=null;pull()}
  catch(e){setMsgs(o=>o.filter(m=>m.cid!==cid));if(e.data?.closed)setClosed(true);setErr(e.message||'Could not send')}};
 const submit=e=>{e.preventDefault();const t=text;setText('');send(t)};
 const can=p.joined&&p.name&&p.st!=='pending'&&p.st!=='banned';
 return <aside className={`live-chat lc-${mode} relative flex flex-col min-h-0`} aria-label="Live chat">
  <header className="lc-head flex items-center gap-2 px-3 h-11 shrink-0">
   <span className="flex items-center gap-1.5 text-[13px] font-semibold"><span className="w-1.5 h-1.5 rounded-full bg-[#ff3b30] animate-pulse"/>Live chat</span>
   <Watching n={viewers} className="text-[11.5px] text-white/60"/>
   <span className="ml-auto flex items-center gap-0.5">
    {mode!=='below'&&<button type="button" onClick={()=>setMode(mode==='overlay'?'dock':'overlay')} aria-label={mode==='overlay'?'Dock chat beside the video':'Show chat over the video'} title={mode==='overlay'?'Dock beside video':'Overlay on video'} className="lc-btn w-8 h-8 grid place-items-center rounded-full text-white/70 hover:text-white hover:bg-white/10"><svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2"/>{mode==='overlay'?<path d="M15 5v14"/>:<rect x="12" y="10" width="6" height="6" rx="1" fill="currentColor"/>}</svg></button>}
    <button type="button" onClick={()=>setMode('off')} aria-label="Hide chat" title="Hide chat" className="lc-hide w-8 h-8 grid place-items-center rounded-full text-white/70 hover:text-white hover:bg-white/10"><svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span></header>
  <div ref={box} onScroll={e=>{const b=e.currentTarget;stick.current=b.scrollHeight-b.scrollTop-b.clientHeight<60}} className="lc-list flex-1 min-h-0 overflow-y-auto noscroll px-3 py-2 relative" aria-live="polite">
   {!msgs.length&&<div className="lc-empty h-full grid place-items-center text-center px-6"><div><div className="text-[28px]">🙌</div><div className="mt-1 text-[13.5px] font-semibold">Welcome to the live chat</div><div className="mt-1 text-[12px] text-white/55">Say hello, share a prayer point or tap a reaction.</div></div></div>}
   {msgs.map(m=><div key={m.id} className={`lc-msg text-[13.5px] leading-[1.4] py-[3px] break-words ${m.pending?'opacity-60':''} ${m.bot?'lc-bot':''}`}><b className="lc-name font-semibold mr-1.5" style={{color:m.bot?'#ffb000':`hsl(${nameHue(m.uid)} 70% 72%)`}}>{m.uid===p.uid?'You':m.name}</b>{m.hidden?<i className="text-white/45">hidden ({m.why})</i>:<span className={EMOJI_ONLY.test(m.text||'')?'text-[20px] align-middle':'text-white/90'}><Rich t={m.text}/></span>}</div>)}
  </div>
  <div className="lc-floats pointer-events-none absolute right-2 bottom-24 w-24 h-64 overflow-hidden" aria-hidden="true">{floats.map(f=><span key={f.k} className="lc-float absolute bottom-0 text-[24px]" style={{left:f.x+'%'}}>{f.e}</span>)}</div>
  <div className="lc-foot shrink-0 px-2.5 pt-1.5" style={{paddingBottom:'max(8px,env(safe-area-inset-bottom))'}}>
   {closed?<div className="text-center text-[12px] text-white/55 py-3">The stream has ended — chat is closed.</div>:!can?<button type="button" onClick={onJoin} className="lc-join w-full h-10 rounded-full grad text-black text-[13px] font-semibold">{p.st==='pending'?'Waiting for approval to chat':'Join Brethren to chat'}</button>:<>
   <div className="lc-quick flex gap-1 mb-1.5" role="group" aria-label="Quick reactions">{QUICK.map(e=><button key={e} type="button" onClick={()=>send(e)} aria-label={`React ${e}`} className="lc-react flex-1 h-8 rounded-full bg-white/[.07] hover:bg-white/[.14] active:scale-90 transition text-[17px]">{e}</button>)}</div>
   <form onSubmit={submit} className="flex items-center gap-2"><input value={text} onChange={e=>setText(e.target.value)} maxLength={300} placeholder="Say something…" aria-label="Chat message" enterKeyHint="send" className="lc-input flex-1 min-w-0 h-10 rounded-full bg-white/[.08] ring-1 ring-white/10 focus:ring-[#ff6a00]/60 px-4 text-[15px] md:text-[13.5px] outline-none placeholder-white/40"/>
    <button type="submit" disabled={!text.trim()} aria-label="Send" className="lc-send w-10 h-10 shrink-0 rounded-full grad text-black grid place-items-center disabled:opacity-40"><svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor"><path d="M3.4 20.4l17.45-7.48a1 1 0 000-1.84L3.4 3.6a1 1 0 00-1.39 1.19L4 12l-1.99 7.21a1 1 0 001.39 1.19z"/></svg></button></form></>}
   {err&&<div role="alert" className="lc-err mt-1 text-[11.5px] text-[#ffb4a8] px-1">{err}</div>}
  </div></aside>}
