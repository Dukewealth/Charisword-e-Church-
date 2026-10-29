// v29 voice notes: WhatsApp-style hold-to-record (slide left to cancel, quick tap locks), live waveform, and a
// player with seekable waveform + 1x/1.5x/2x speed. Audio is Opus (webm/ogg) or AAC (Safari) and capped at ~1MB.
import {useEffect,useRef,useState,useCallback} from 'react';
export const VOICE_MAX_S=120;const WF='0123456789abcdefghijklmnopqrstuv';
export const fmt=s=>{s=Math.max(0,Math.round(s||0));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const pickMime=()=>{const M=window.MediaRecorder;if(!M)return null;for(const t of ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm'])if(M.isTypeSupported?.(t))return t;return ''};
export const canRecord=()=>typeof window!=='undefined'&&!!window.MediaRecorder&&!!navigator.mediaDevices?.getUserMedia;
const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(new Error('Could not read the recording'));r.readAsDataURL(blob)});
const squash=(lv,n=40)=>{if(!lv.length)return '0'.repeat(n);const out=[];const mx=Math.max(.02,...lv);for(let i=0;i<n;i++){const a=Math.floor(i*lv.length/n),b=Math.max(a+1,Math.floor((i+1)*lv.length/n));let s=0;for(let j=a;j<b;j++)s=Math.max(s,lv[j]||0);out.push(WF[Math.min(31,Math.round(s/mx*31))])}return out.join('')};
export const micError=e=>e?.name==='NotAllowedError'||e?.name==='SecurityError'?'Microphone access is blocked. Allow it in your browser’s site settings to send voice messages.':e?.name==='NotFoundError'?'No microphone was found on this device.':e?.name==='NotReadableError'?'Your microphone is being used by another app.':'Could not start recording.';
// Recorder hook: start() → recording; stop(true) resolves the clip {b64,d,wf,url,type}; stop(false) discards.
export function useRecorder(){const [st,setSt]=useState({on:false,t:0,lv:[]});const r=useRef({});
 const cleanup=()=>{const x=r.current;clearInterval(x.iv);try{x.ac?.close()}catch(e){}x.stream?.getTracks().forEach(t=>t.stop());r.current={};setSt({on:false,t:0,lv:[]})};
 useEffect(()=>()=>{try{r.current.rec?.state!=='inactive'&&r.current.rec?.stop()}catch(e){}cleanup()},[]);
 const start=useCallback(async()=>{if(r.current.rec)return;if(!canRecord())throw new Error('Voice messages aren’t supported in this browser.');
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const mime=pickMime();let rec;try{rec=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:32000})}catch(e){rec=new MediaRecorder(stream)}
  const chunks=[];rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};const x={rec,stream,chunks,t0:Date.now(),lv:[]};r.current=x;
  try{const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();const an=ac.createAnalyser();an.fftSize=512;ac.createMediaStreamSource(stream).connect(an);x.ac=ac;const buf=new Uint8Array(an.fftSize);
   x.iv=setInterval(()=>{an.getByteTimeDomainData(buf);let s=0;for(const v of buf){const d=(v-128)/128;s+=d*d}x.lv.push(Math.sqrt(s/buf.length));setSt({on:true,t:(Date.now()-x.t0)/1000,lv:x.lv.slice(-48)})},100)}
  catch(e){x.iv=setInterval(()=>{x.lv.push(.1);setSt({on:true,t:(Date.now()-x.t0)/1000,lv:x.lv.slice(-48)})},100)}
  rec.start(250);setSt({on:true,t:0,lv:[]})},[]);
 const stop=useCallback(keep=>new Promise((ok,no)=>{const x=r.current;if(!x.rec){ok(null);return}const d=(Date.now()-x.t0)/1000;const lv=x.lv;
  x.rec.onstop=async()=>{const type=(x.rec.mimeType||'audio/webm').split(';')[0];cleanup();if(!keep||d<.8){ok(null);return}
   const blob=new Blob(x.chunks,{type});if(blob.size>1000*1024){no(new Error('That voice message is too long — keep it under 2 minutes.'));return}
   try{ok({b64:await b64(blob),d:Math.max(1,Math.min(VOICE_MAX_S,Math.round(d))),wf:squash(lv),url:URL.createObjectURL(blob),type})}catch(e){no(e)}};
  try{x.rec.requestData?.()}catch(e){}try{x.rec.stop()}catch(e){cleanup();ok(null)}}),[]);
 return {...st,start,stop}}
export const Wave=({lv,live,p=0,c='bg-white/70',dim='bg-white/25',onSeek})=>{const n=lv.length;return <div className={`wave flex items-center gap-[2px] h-7 ${onSeek?'cursor-pointer':''}`} onClick={onSeek?e=>{const b=e.currentTarget.getBoundingClientRect();onSeek(Math.min(1,Math.max(0,(e.clientX-b.left)/b.width)))}:undefined} aria-hidden="true">
 {lv.map((v,i)=><i key={i} className={`block w-[3px] rounded-full ${live||i/n<p?c:dim}`} style={{height:`${Math.max(12,Math.round(v*100))}%`}}/>)}</div>};
let playing=null;
// Player: round play button, waveform (seekable), time, speed chip. Only one note plays at a time.
export function VoiceNote({au,src,mine,av}){const a=useRef(null);const [on,setOn]=useState(false);const [t,setT]=useState(0);const [rate,setRate]=useState(1);const [err,setErr]=useState(false);const [busy,setBusy]=useState(false);
 const lv=String(au?.wf||'').split('').map(ch=>Math.max(0,WF.indexOf(ch))/31);const levels=lv.length?lv:Array(40).fill(.2);const d=au?.d||0;const url=src||(au?.id?`/api/voice/${au.id}`:null);
 useEffect(()=>()=>{if(playing===a.current)playing=null;try{a.current?.pause()}catch(e){}},[]);
 const el=()=>{if(!a.current){const x=new Audio();x.preload='none';x.src=url;x.onplay=()=>{setOn(true);setBusy(false)};x.onpause=()=>setOn(false);x.onended=()=>{setOn(false);setT(0)};x.ontimeupdate=()=>setT(x.currentTime);x.onwaiting=()=>setBusy(true);x.onplaying=()=>setBusy(false);x.onerror=()=>{setErr(true);setBusy(false);setOn(false)};a.current=x}return a.current};
 const toggle=async e=>{e?.stopPropagation();const x=el();if(!x.paused){x.pause();return}if(playing&&playing!==x)playing.pause();playing=x;x.playbackRate=rate;setBusy(true);setErr(false);try{await x.play()}catch(er){setBusy(false);if(er.name!=='AbortError')setErr(true)}};
 const seek=f=>{const x=el();const dur=isFinite(x.duration)&&x.duration?x.duration:d;try{x.currentTime=f*dur;setT(f*dur)}catch(e){}};
 const speed=e=>{e.stopPropagation();const n=rate===1?1.5:rate===1.5?2:1;setRate(n);if(a.current)a.current.playbackRate=n};
 const dur=a.current&&isFinite(a.current.duration)&&a.current.duration?a.current.duration:d;
 return <div className={`voice-note flex items-center gap-2 min-w-[220px] max-w-[280px] py-1 ${mine?'pr-1':''}`} onClick={e=>e.stopPropagation()}>
  {!mine&&av}
  <button type="button" onClick={toggle} aria-label={on?'Pause voice message':'Play voice message'} className={`vn-play w-9 h-9 shrink-0 rounded-full grid place-items-center ${mine?'text-[#ffd9b8]':'text-white/85'}`}>
   {busy?<span className="w-5 h-5 rounded-full border-2 border-white/25 border-t-white animate-spin"/>:on?<svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>:<svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>}</button>
  <div className="flex-1 min-w-0"><Wave lv={levels} p={dur?t/dur:0} c={mine?'bg-[#ffd9b8]':'bg-[#ff9f0a]'} dim={mine?'bg-white/30':'bg-white/25'} onSeek={seek}/>
   <div className="flex items-center justify-between text-[10px] text-white/55 -mt-0.5"><span className="vn-time tabular-nums">{err?'Couldn’t play':fmt(on||t?t:d)}</span>{(on||rate!==1)&&<button type="button" onClick={speed} className="vn-speed px-1.5 rounded-full bg-white/15 text-white font-semibold text-[10px]">{rate}×</button>}</div></div>
 </div>}
// Recording bar shown in place of the composer pill.
export function RecBar({rec,locked,slide,onCancel}){return <div className="rec-bar flex-1 min-w-0 flex items-center gap-2 h-11 rounded-full bg-[#1f2023] ring-1 ring-white/10 px-3">
 {locked?<button type="button" onClick={onCancel} aria-label="Delete recording" className="rec-trash w-8 h-8 grid place-items-center rounded-full text-white/70 hover:text-red-400"><svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>:<span className="rec-dot w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0"/>}
 <span className="rec-time tabular-nums text-[13px] text-white/85 w-10 shrink-0">{fmt(rec.t)}</span>
 {locked?<div className="flex-1 min-w-0 overflow-hidden flex justify-end"><Wave lv={rec.lv} live c="bg-[#ff9f0a]"/></div>:<span className="rec-slide flex-1 text-center text-[12px] text-white/45 truncate" style={{transform:`translateX(${Math.min(0,slide)}px)`,opacity:1+Math.min(0,slide)/140}}>‹ Slide to cancel</span>}
</div>}
