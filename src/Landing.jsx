import {FLAGS} from './flags.js';import {useMyList,toggleList} from './mylist.js';import {useState,useRef,useEffect,Component} from 'react';import Cover from './Cover.jsx';import {startSound,forget,useBlocked,loud,isUnlocked} from './sound.js';
let apiP=null;
export function loadAPI(){if(window.YT?.Player)return Promise.resolve();if(apiP)return apiP;
 apiP=new Promise((res,rej)=>{const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{prev&&prev()}catch(e){}res()};
  const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.async=true;s.onerror=()=>rej(new Error('yt api blocked'));document.head.appendChild(s);
  const t=setInterval(()=>{if(window.YT?.Player){clearInterval(t);res()}},200);setTimeout(()=>{clearInterval(t);rej(new Error('yt api timeout'))},8000)});
 return apiP}
export class FrameBoundary extends Component{state={err:false};static getDerivedStateFromError(){return{err:true}}componentDidCatch(e){console.error('Frame crashed',e);this.props.onError?.()}render(){return this.state.err?null:this.props.children}}
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const src=(id,live,c)=>`https://www.youtube.com/embed/${id}?autoplay=1&mute=0&playsinline=1&controls=${c?1:0}&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}${live?'':''}`;
export default function Frame({videoId,live=false,mode='intro',onLift=()=>{},onDone=()=>{},onFail,expose=false}){
 const [pos,setPos]=useState(mode==='overlay'?'up':'down');const [playing,setPlaying]=useState(false);const [needTap,setNeedTap]=useState(false);const [interactive,setInteractive]=useState(false);const [ever,setEver]=useState(false);const [mask,setMask]=useState(true);
 const ifr=useRef();const bufAt=useRef(0);const errN=useRef(0);const pl=useRef();const lifted=useRef(false);const poll=useRef();const prog=useRef({t:-1,at:0,max:0,ok:false});const failed=useRef(false);
 const fail=why=>{if(failed.current||lifted.current||!onFail)return false;failed.current=true;window.__ytFail=why;onFail(why);return true};
 const lift=()=>{if(lifted.current)return;lifted.current=true;clearInterval(poll.current);setPos('up');onLift();setTimeout(()=>{try{pl.current?.stopVideo?.()}catch(e){}onDone()},RM()?350:1500)};
 useEffect(()=>{if(!ever)return;const t=setTimeout(()=>setMask(false),4000);return()=>clearTimeout(t)},[ever]);
 useEffect(()=>{if(mode==='overlay'){const t=setTimeout(()=>setPos('down'),30);return()=>clearTimeout(t)}},[]); // eslint-disable-line react-hooks/exhaustive-deps -- intentional: (re)create player/timers only on these keys; latest callbacks read via refs/props at call time
 // upgrade the already-rendered iframe to API control
 useEffect(()=>{if(!videoId)return;setPlaying(false);setNeedTap(false);setEver(false);setMask(true);let dead=false;
  const tap=setTimeout(()=>{if(!dead)setNeedTap(true)},3000);prog.current={t:-1,at:Date.now(),max:0,ok:false};
  const startDog=setTimeout(()=>{if(!dead&&live&&!prog.current.ok&&!document.hidden)fail('live-no-start')},6000);
  loadAPI().then(()=>{if(dead||!ifr.current)return;pl.current=new window.YT.Player(ifr.current,{events:{
   onReady:e=>{startSound(e.target);if(expose)window.__yt=e.target;else window.__yto=e.target},
   onStateChange:e=>{bufAt.current=e.data===3?(bufAt.current||Date.now()):0;if(e.data===1){errN.current=0;prog.current.ok=true}const on=e.data===1;if(on&&isUnlocked())loud(e.target);setPlaying(on);if(on){setNeedTap(false);setEver(true)}
    if(on&&!live&&mode==='intro'&&!poll.current)poll.current=setInterval(()=>{try{const p=e.target,d=p.getDuration(),t=p.getCurrentTime(),P=prog.current;
      if(t>P.t-0.01&&t-P.max<3)P.max=Math.max(P.max,t);P.t=t;
      if(d>5&&t>=d-0.5&&P.max>=d-1.5)lift()}catch(x){}},150);
    if(e.data===0){const p=e.target;let d=0;try{d=p.getDuration()}catch(x){}
     if(live||mode==='overlay'||(d>5&&prog.current.max>=d-3))lift();
     else{window.__ytFalseEnd=(window.__ytFalseEnd||0)+1;try{p.seekTo(prog.current.max||0,true);p.playVideo()}catch(x){}}}},
   onError:e=>{window.__ytErr=(window.__ytErr||0)+1;if(live&&fail('live-error-'+e.data))return;if([100,101,150].includes(e.data)&&fail('embed-'+e.data))return;if(errN.current++<3)setTimeout(()=>{try{const p=e.target;const t=live?undefined:p.getCurrentTime?.();p.loadVideoById({videoId,startSeconds:t||0});if(isUnlocked())loud(p)}catch(x){}},1500);else{setNeedTap(true);setInteractive(true)}}}})}).catch(()=>{if(!dead){setInteractive(true);}});
  const recover=()=>{const p=pl.current;if(!p?.getPlayerState)return;window.__ytRecover=(window.__ytRecover||0)+1;
   try{if(live){p.seekTo(p.getDuration(),true);p.playVideo()}else{const t=Math.max(p.getCurrentTime?.()||0,prog.current.max||0);p.loadVideoById({videoId,startSeconds:t})}if(isUnlocked())loud(p)}catch(x){}bufAt.current=Date.now()};
  const watch=setInterval(()=>{if(bufAt.current&&Date.now()-bufAt.current>8000)recover();
   const p=pl.current;if(!live&&p?.getPlayerState&&p.getPlayerState()===1&&!document.hidden){const t=p.getCurrentTime(),P=prog.current;if(P.lt===undefined||t!==P.lt){P.lt=t;P.lat=Date.now()}else if(Date.now()-P.lat>6000){P.lat=Date.now();recover()}}},1000);
  const vis=()=>{const p=pl.current;if(document.visibilityState==='visible'&&p?.playVideo&&!lifted.current){try{if(live)p.seekTo(p.getDuration(),true);p.playVideo()}catch(x){}}};
  document.addEventListener('visibilitychange',vis);
  return()=>{dead=true;forget(pl.current);try{pl.current?.destroy()}catch(x){}clearInterval(watch);document.removeEventListener('visibilitychange',vis);clearTimeout(tap);clearTimeout(startDog);clearInterval(poll.current);poll.current=null}},[videoId]); // eslint-disable-line react-hooks/exhaustive-deps -- intentional: (re)create player/timers only on these keys; latest callbacks read via refs/props at call time
 useEffect(()=>{const key=e=>{if(e.key==='Escape'||e.key==='ArrowDown'||e.key==='PageDown'||e.key===' '||(mode==='overlay'&&e.key==='ArrowUp'))lift()};
  const wheel=e=>{if(Math.abs(e.deltaY)>25)lift()};let y0=null;
  const ts=e=>{y0=e.touches[0].clientY};const te=e=>{if(y0!=null&&y0-e.changedTouches[0].clientY>50)lift();y0=null};
  addEventListener('keydown',key);addEventListener('wheel',wheel,{passive:true});addEventListener('touchstart',ts,{passive:true});addEventListener('touchend',te,{passive:true});
  return()=>{removeEventListener('keydown',key);removeEventListener('wheel',wheel);removeEventListener('touchstart',ts);removeEventListener('touchend',te)}},[mode]); // eslint-disable-line react-hooks/exhaustive-deps -- intentional: (re)create player/timers only on these keys; latest callbacks read via refs/props at call time
 const tapPlay=()=>{try{pl.current?.playVideo?.()}catch(e){}setInteractive(true);setNeedTap(false);setTimeout(()=>{if(!pl.current?.getPlayerState||pl.current.getPlayerState()!==1)setNeedTap(true)},2500)};
 return <div className={`curtain grad fixed inset-0 z-[60] h-[100dvh] w-screen ${pos==='up'?'curtain-up':''}`} data-mode={mode} style={{padding:'calc(clamp(8px,1.4vw,20px) + env(safe-area-inset-top)) calc(clamp(8px,1.4vw,20px) + env(safe-area-inset-right)) calc(clamp(8px,1.4vw,20px) + env(safe-area-inset-bottom)) calc(clamp(8px,1.4vw,20px) + env(safe-area-inset-left))'}}>
  <div className="h-full w-full">
  <div className="relative h-full w-full overflow-hidden rounded-[clamp(14px,1.9vw,24px)] bg-ink" style={{containerType:'size'}}>
   {!playing&&<div className="absolute inset-0 grid place-items-center"><span className="w-10 h-10 rounded-full border-2 border-brand/30 border-t-brand animate-spin"/></div>}
   {videoId&&<Cover style={interactive||(mode==='overlay'&&!live)?{pointerEvents:'auto'}:undefined}><iframe key={videoId} ref={ifr} src={src(videoId,live,mode==='overlay'&&!live)} title="Charisword e-Church" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="w-full h-full border-0"/></Cover>}
   {videoId&&<div aria-hidden="true" className={`frame-mask pointer-events-none absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-black via-black/70 to-transparent transition-opacity duration-1000 ${mask?'opacity-100':'opacity-0'}`}/>}
   {videoId&&!ever&&<div className="frame-poster absolute inset-0 grid place-items-center bg-ink"><img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" className="absolute inset-0 w-full h-full object-cover scale-[1.34] opacity-60"/>{!needTap&&<span className="relative w-10 h-10 rounded-full border-2 border-brand/30 border-t-brand animate-spin"/>}</div>}
   {needTap&&!playing&&pos==='down'&&<button onClick={tapPlay} className="tap-play absolute inset-0 grid place-items-center bg-black/40"><span className="flex flex-col items-center gap-3"><span className="grad w-20 h-20 rounded-full grid place-items-center text-black text-3xl shadow-[0_0_40px_rgba(255,106,0,.6)]">▶</span><span className="text-xs tracking-widest uppercase text-white/80">Tap to play</span></span></button>}
   {live&&<span className="live-badge absolute top-4 right-4 flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-full grad text-black shadow-lg"><span className="relative flex w-2 h-2"><span className="absolute inset-0 rounded-full bg-black animate-ping"/><span className="relative w-2 h-2 rounded-full bg-black"/></span>LIVE</span>}
   {mode==='overlay'&&<FrameList id={videoId} live={live}/>}{mode==='overlay'&&<button onClick={lift} aria-label="close" className={`absolute top-4 ${live?'right-24':'right-4'} w-9 h-9 rounded-full bg-black/50 backdrop-blur ring-1 ring-white/20 grid place-items-center hover:bg-black/70`}>✕</button>}
   <button onClick={lift} aria-label="continue" className="chev absolute bottom-3 left-1/2 -translate-x-1/2 w-10 h-10 grid place-items-center text-white/80 hover:text-white drop-shadow"><svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M6 15l6-6 6 6"/></svg></button>
   {pos==='down'&&<SoundPill/>}
  </div></div></div>}

export function SoundPill({className='absolute bottom-4 right-4'}){const b=useBlocked();if(!b)return null;return <button aria-label="tap for sound" className={`sound-pill ${className} z-[5] flex items-center gap-2 h-10 px-4 rounded-full grad text-black text-[12px] font-semibold shadow-[0_0_24px_rgba(255,106,0,.55)] animate-pulse hover:brightness-110`}><svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6"/></svg>Tap for sound</button>}
function FrameList({id,live}){const l=useMyList();const on=l.includes(id);if(!FLAGS.myList)return null;return <button onClick={()=>toggleList(id)} aria-label={on?'Remove from My List':'Add to My List'} aria-pressed={on} title={on?'Remove from My List':'Add to My List'} className={`list-btn absolute top-4 ${live?'right-36':'right-16'} w-9 h-9 rounded-full bg-black/50 backdrop-blur ring-1 ring-white/20 grid place-items-center hover:bg-black/70 ${on?'text-brand':''}`}><svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={on?'M5 12.5l4.5 4.5L19 7':'M12 5v14M5 12h14'}/></svg></button>}
