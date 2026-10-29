// v29 1:1 voice & video calls (WebRTC). Signaling goes through /api/chat (KV) by short polling; media is peer-to-peer
// via Google STUN plus TURN when configured server-side. Mounted once app-wide so calls ring on any page while open.
import {useEffect,useRef,useState,useCallback} from 'react';import {api} from './chatapi.js';import {Avatar} from './Photo.jsx';import {getProfile} from './profile.js';import {key} from './avatar.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const fmtDur=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
export const startCall=(peer,video)=>window.dispatchEvent(new CustomEvent('cw-call',{detail:{peer,video:!!video}}));
let iceCache=null;const getIce=async()=>{if(iceCache&&Date.now()-iceCache.t<45*60e3)return iceCache.s;try{const r=await api('ice',{body:{}});iceCache={t:Date.now(),s:r.iceServers||[]};return iceCache.s}catch(e){return [{urls:['stun:stun.l.google.com:19302']}]}};
const gather=(pc,ms=2000)=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,ms);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok()}})});
const mediaErr=(e,video)=>e?.name==='NotAllowedError'||e?.name==='SecurityError'?`${video?'Camera and microphone':'Microphone'} access is blocked. Allow it in your browser’s site settings, then try again.`:e?.name==='NotFoundError'||e?.name==='OverconstrainedError'?`No ${video?'camera or ':''}microphone was found on this device.`:e?.name==='NotReadableError'?`Your ${video?'camera or ':''}microphone is in use by another app.`:'Could not access your microphone.';
// Tones (WebAudio): ringtone for incoming, ringback for outgoing. No audio files to download.
function tone(kind){let ac,iv,dead=false;try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return ()=>{}}
 const beep=(f,dur,g=.08)=>{if(dead)return;const o=ac.createOscillator(),v=ac.createGain();o.frequency.value=f;o.type='sine';v.gain.setValueAtTime(0,ac.currentTime);v.gain.linearRampToValueAtTime(g,ac.currentTime+.02);v.gain.setValueAtTime(g,ac.currentTime+dur-.05);v.gain.linearRampToValueAtTime(0,ac.currentTime+dur);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+dur)};
 const play=kind==='in'?()=>{beep(784,.18);setTimeout(()=>beep(988,.18),220);setTimeout(()=>beep(1175,.28),440);try{navigator.vibrate?.([300,200,300])}catch(e){}}:()=>{beep(425,1,.05)};
 ac.resume?.().catch(()=>{});play();iv=setInterval(play,kind==='in'?2200:3000);return ()=>{dead=true;clearInterval(iv);try{navigator.vibrate?.(0)}catch(e){}try{ac.close()}catch(e){}}}
const END_TXT={ended:'Call ended',missed:'No answer',declined:'Call declined',busy:'Busy on another call'};
export default function CallLayer(){const [c,setC]=useState(null);const [ui,setUi]=useState({mute:false,cam:true,spk:true,front:true,t:0,conn:'',big:'remote'});const [err,setErr]=useState('');
 const R=useRef({});const remoteV=useRef();const localV=useRef();const remoteA=useRef();const cur=useRef(null);cur.current=c;const seen=useRef(new Set());
 const stopTone=()=>{R.current.tone?.();R.current.tone=null};
 const teardown=useCallback(()=>{const x=R.current;stopTone();clearTimeout(x.poll);clearInterval(x.tick);clearTimeout(x.dc);x.dead=true;try{x.pc?.close()}catch(e){}x.local?.getTracks().forEach(t=>t.stop());R.current={}},[]);
 const close=useCallback((why,ms=1800)=>{teardown();setC(v=>v?{...v,st:'over',why}:v);setTimeout(()=>setC(v=>v?.st==='over'?null:v),ms)},[teardown]);
 const hang=useCallback(async(why)=>{const v=cur.current;if(!v)return;const id=v.id;close(why||'Call ended');if(id)try{await api('callend',{body:{id,...(why==='decline'?{why:'decline'}:{})}})}catch(e){}window.dispatchEvent(new Event('cw-call-done'))},[close]);
 // Peer connection shared by both directions.
 const mkPc=useCallback(async(video)=>{const x=R.current;const pc=new RTCPeerConnection({iceServers:await getIce(),bundlePolicy:'max-bundle'});x.pc=pc;x.q=x.q||[];x.sent=false;
  x.local.getTracks().forEach(t=>pc.addTrack(t,x.local));if(!x.local.getVideoTracks().length&&video)pc.addTransceiver('video',{direction:'recvonly'});
  pc.onicecandidate=e=>{if(!e.candidate||!x.sent)return;const id=cur.current?.id;if(id)api('callice',{body:{id,cand:JSON.stringify(e.candidate.toJSON())}}).catch(()=>{})};
  pc.ontrack=e=>{const s=e.streams[0]||new MediaStream([e.track]);x.remote=s;if(remoteV.current)remoteV.current.srcObject=s;if(remoteA.current){remoteA.current.srcObject=s;remoteA.current.play?.().catch(()=>{})}setUi(u=>({...u,rv:s.getVideoTracks().length>0}))};
  pc.onconnectionstatechange=()=>{const s=pc.connectionState;setUi(u=>({...u,conn:s}));if(s==='connected'){clearTimeout(x.dc);if(!x.t0){x.t0=Date.now();x.tick=setInterval(()=>setUi(u=>({...u,t:(Date.now()-x.t0)/1000})),1000)}}
   if(s==='disconnected'){clearTimeout(x.dc);x.dc=setTimeout(()=>{if(pc.connectionState!=='connected')hang('Connection lost')},12000)}if(s==='failed')hang('Connection failed — the network blocked the call')};
  return pc},[hang]);
 const getMedia=async video=>{try{return {s:await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:video?{facingMode:'user',width:{ideal:640},height:{ideal:480}}:false})}}
  catch(e){if(video){return {s:await navigator.mediaDevices.getUserMedia({audio:true}),note:'Camera unavailable — continuing with voice only.'}}throw e}};
 const pollLoop=useCallback(()=>{const x=R.current;const go=async()=>{if(x.dead)return;const v=cur.current;if(!v?.id)return;try{const r=await api('callpoll',{body:{id:v.id}});if(x.dead)return;
   const st=r.call.st;if(r.sdp&&x.pc&&!x.pc.remoteDescription&&v.dir==='out'&&st==='live'){stopTone();await x.pc.setRemoteDescription({type:'answer',sdp:r.sdp});setC(o=>o&&{...o,st:'live'});for(const cd of x.q.splice(0))await x.pc.addIceCandidate(cd).catch(()=>{})}
   for(const cd of r.cands||[]){if(x.pc?.remoteDescription)await x.pc.addIceCandidate(cd).catch(()=>{});else x.q.push(cd)}
   if(['ended','missed','declined','busy'].includes(st)){window.dispatchEvent(new Event('cw-call-done'));close(v.dir==='out'?END_TXT[st]:st==='ended'?'Call ended':'Call ended');return}}
  catch(e){if(e.status===404||e.status===403){close('Call ended');return}}
  x.poll=setTimeout(go,x.pc?.connectionState==='connected'?3000:1000)};go()},[close]);
 const begin=useCallback(async({peer,video})=>{if(cur.current){setErr('You’re already on a call');setTimeout(()=>setErr(''),2500);return}
  if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia){setErr('Calls aren’t supported in this browser.');setTimeout(()=>setErr(''),3500);return}
  R.current={};setUi({mute:false,cam:!!video,spk:true,front:true,t:0,conn:'',big:'remote'});setC({id:null,peer,video,dir:'out',st:'calling'});
  let m;try{m=await getMedia(video)}catch(e){setC(null);teardown();setErr(mediaErr(e,video));setTimeout(()=>setErr(''),5000);return}
  const x=R.current;x.local=m.s;if(m.note){setErr(m.note);setTimeout(()=>setErr(''),3500)}if(localV.current)localV.current.srcObject=m.s;setUi(u=>({...u,cam:m.s.getVideoTracks().length>0}));
  try{const pc=await mkPc(video);await pc.setLocalDescription(await pc.createOffer());await gather(pc);if(x.dead)return;
   const r=await api('callstart',{body:{peer:peer.uid,video:video?'1':'0',sdp:pc.localDescription.sdp}});if(x.dead){api('callend',{body:{id:r.call.id}}).catch(()=>{});return}
   setC(o=>o&&{...o,id:r.call.id,st:r.call.st==='busy'?'busy':'ringing'});cur.current={...cur.current,id:r.call.id,dir:'out'};x.sent=true;
   if(r.call.st==='busy'){window.dispatchEvent(new Event('cw-call-done'));close(END_TXT.busy,2500);return}
   x.tone=tone('out');pollLoop()}catch(e){teardown();setC(null);setErr(e.message||'Could not start the call');setTimeout(()=>setErr(''),4000)}},[mkPc,pollLoop,teardown,close]);
 const accept=useCallback(async()=>{const v=cur.current;if(!v||v.st!=='incoming')return;stopTone();setC(o=>({...o,st:'connecting'}));
  let m;try{m=await getMedia(v.video)}catch(e){setErr(mediaErr(e,v.video));setTimeout(()=>setErr(''),5000);hang('decline');return}
  const x=R.current;x.local=m.s;if(m.note){setErr(m.note);setTimeout(()=>setErr(''),3500)}if(localV.current)localV.current.srcObject=m.s;setUi(u=>({...u,cam:m.s.getVideoTracks().length>0}));
  try{let off=null;for(let i=0;i<4&&!off;i++){const r=await api('callpoll',{body:{id:v.id}});if(['ended','missed','declined','busy'].includes(r.call.st)){close('Call ended');return}off=r.sdp;x.q.push?.(...(r.cands||[]));if(!off)await sleep(600)}
   if(!off)throw new Error('Call setup failed');const pc=await mkPc(v.video);await pc.setRemoteDescription({type:'offer',sdp:off});for(const cd of x.q.splice(0))await pc.addIceCandidate(cd).catch(()=>{});await pc.setLocalDescription(await pc.createAnswer());await gather(pc);if(x.dead)return;
   await api('callans',{body:{id:v.id,sdp:pc.localDescription.sdp}});x.sent=true;setC(o=>o&&{...o,st:'live'});pollLoop()}catch(e){setErr(e.message);setTimeout(()=>setErr(''),3500);hang()}},[mkPc,pollLoop,hang,close]);
 // Incoming: heartbeat pushes 'cw-ring'; while signed in and visible we also poll every 4s for snappier ringing.
 const onRing=useCallback(rg=>{if(!rg?.id||seen.current.has(rg.id))return;if(cur.current){return}seen.current.add(rg.id);R.current={};setUi({mute:false,cam:!!rg.video,spk:true,front:true,t:0,conn:'',big:'remote'});
  setC({id:rg.id,peer:rg.peer,video:rg.video,dir:'in',st:'incoming'});cur.current={id:rg.id,dir:'in',st:'incoming',video:rg.video};R.current.tone=tone('in');R.current.q=[];
  // Stop ringing if the caller gives up: check the call state every 2s.
  const chk=async()=>{const x=R.current;if(x.dead||cur.current?.st!=='incoming')return;try{const r=await api('ring',{body:{}});if(!r.ring||r.ring.id!==rg.id){close('Missed call',1500);window.dispatchEvent(new Event('cw-call-done'));return}}catch(e){}x.poll=setTimeout(chk,2000)};R.current.poll=setTimeout(chk,2000)},[close]);
 useEffect(()=>{const f=e=>onRing(e.detail);const g=e=>begin(e.detail);addEventListener('cw-ring',f);addEventListener('cw-call',g);
  let t;const loop=async()=>{const p=getProfile();if(p.joined&&p.name&&p.st==='ok'&&!cur.current&&document.visibilityState==='visible')try{const r=await api('ring',{body:{}});if(r.ring)onRing(r.ring)}catch(e){}t=setTimeout(loop,4000)};t=setTimeout(loop,2500);
  const unload=()=>{const v=cur.current;if(v?.id&&v.st!=='over'){const p=getProfile();try{navigator.sendBeacon?.('/api/chat?a=callend',new Blob([JSON.stringify({uid:p.uid,name:p.name,k:key(),id:v.id})],{type:'application/json'}))}catch(e){}}};
  addEventListener('pagehide',unload);return()=>{removeEventListener('cw-ring',f);removeEventListener('cw-call',g);removeEventListener('pagehide',unload);clearTimeout(t)}},[onRing,begin]);
 useEffect(()=>()=>teardown(),[teardown]);
 useEffect(()=>{const x=R.current;if(localV.current&&x.local)localV.current.srcObject=x.local;if(remoteV.current&&x.remote)remoteV.current.srcObject=x.remote},[c?.st,ui.big]);
 const toggleMute=()=>{const t=R.current.local?.getAudioTracks()[0];if(!t)return;t.enabled=!t.enabled;setUi(u=>({...u,mute:!t.enabled}))};
 const toggleCam=()=>{const t=R.current.local?.getVideoTracks()[0];if(!t)return;t.enabled=!t.enabled;setUi(u=>({...u,cam:t.enabled}))};
 const flip=async()=>{const x=R.current;const old=x.local?.getVideoTracks()[0];if(!old||!x.pc)return;const front=!ui.front;
  try{old.stop();const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:640},height:{ideal:480}}});const nt=s.getVideoTracks()[0];
   const snd=x.pc.getSenders().find(z=>z.track?.kind==='video'||z.track===old);await snd?.replaceTrack(nt);x.local.removeTrack(old);x.local.addTrack(nt);if(localV.current)localV.current.srcObject=x.local;setUi(u=>({...u,front,cam:true}))}
  catch(e){setErr('Could not switch camera');setTimeout(()=>setErr(''),2500)}};
 const speaker=async()=>{const on=!ui.spk;const el=remoteA.current;if(el){el.muted=!on;}setUi(u=>({...u,spk:on}))};
 if(!c)return err?<div role="alert" className="call-toast fixed left-1/2 -translate-x-1/2 bottom-24 z-[95] max-w-[90vw] px-4 py-2.5 rounded-xl bg-[#25262b] ring-1 ring-white/10 text-[12.5px] shadow-2xl fade">{err}</div>:null;
 const p=c.peer||{};const vid=c.video&&c.st!=='incoming';const live=c.st==='live';const conn=live&&ui.conn==='connected';
 const status=c.st==='over'?c.why:c.st==='incoming'?`Incoming ${c.video?'video':'voice'} call`:c.st==='calling'?'Starting…':c.st==='ringing'?'Ringing…':c.st==='connecting'?'Connecting…':conn?fmtDur(ui.t):ui.conn==='disconnected'?'Reconnecting…':'Connecting…';
 const Btn=({on,label,t,cls='',onClick,children,dis})=><span className="call-bw flex flex-col items-center gap-1.5"><button type="button" onClick={onClick} disabled={dis} aria-label={label} aria-pressed={on} title={label} className={`call-btn w-[64px] h-[64px] rounded-full grid place-items-center transition active:scale-90 disabled:opacity-30 ${cls}`}>{children}</button>{t&&<span className="call-cap text-[12px] text-white/85">{t}</span>}</span>;
 const I=({d,f})=><svg viewBox="0 0 24 24" className="w-6 h-6" fill={f?'currentColor':'none'} stroke={f?'none':'currentColor'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>;
 const PH='M6.6 10.8a15.4 15.4 0 006.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 013 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z';
 return <div className={`call-screen ios-call fixed inset-0 z-[96] text-white flex flex-col fade ${c.st==='incoming'?'call-incoming':''}`} role="dialog" aria-label={`${c.video?'Video':'Voice'} call with ${p.name}`} data-st={c.st} data-conn={ui.conn}>
  <div className="absolute inset-0 call-bg"/>{p.av&&<img src={p.av} alt="" aria-hidden="true" className="call-bgimg absolute inset-0 w-full h-full object-cover"/>}<div className="absolute inset-0 call-veil"/>
  <audio ref={remoteA} autoPlay className="hidden"/>
  {vid&&<video ref={remoteV} autoPlay playsInline muted className={`remote-video absolute inset-0 w-full h-full object-cover ${conn&&ui.rv?'opacity-100':'opacity-0'} transition-opacity`}/>}
  <div className={`relative z-[1] flex flex-col items-center text-center px-6 ${vid&&conn?'pt-[max(16px,env(safe-area-inset-top))] items-start text-left':'pt-[max(64px,calc(env(safe-area-inset-top)+48px))]'}`}>
   <div className="text-[11px] tracking-wide text-white/60 flex items-center gap-1.5"><svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>End-to-end encrypted</div>
   {!(vid&&conn)&&<div className={`mt-6 ${c.st==='incoming'||c.st==='ringing'?'call-pulse':''} rounded-full`}><Avatar src={p.av} name={p.name} s={112}/></div>}
   <div className={`${vid&&conn?'mt-1 text-[16px]':'mt-5 text-[30px] tracking-[-.01em]'} font-semibold call-name drop-shadow`}>{p.name}</div>
   <div className="call-status mt-1 text-[17px] text-white/70 tabular-nums drop-shadow">{status}</div></div>
  {vid&&<video ref={localV} autoPlay playsInline muted className={`local-video absolute z-[2] right-3 w-[104px] md:w-[150px] aspect-[3/4] object-cover rounded-xl ring-1 ring-white/25 shadow-2xl bg-black ${ui.front?'-scale-x-100':''} ${ui.cam?'':'opacity-0'}`} style={{top:'max(16px,env(safe-area-inset-top))'}}/>}
  {err&&<div role="alert" className="relative z-[3] mx-auto mt-4 max-w-[90%] px-3 py-2 rounded-lg bg-black/60 text-[12px]">{err}</div>}
  <div className="relative z-[1] mt-auto pb-[max(28px,env(safe-area-inset-bottom))] px-6">
   {c.st==='incoming'?<div className="flex items-end justify-around max-w-[340px] mx-auto">
     <div className="flex flex-col items-center gap-2"><Btn label="Decline" t="Decline" cls="call-decline call-red" onClick={()=>hang('decline')}><span className="rotate-[135deg]"><I d={PH} f/></span></Btn></div>
     <div className="flex flex-col items-center gap-2"><Btn label="Accept" t="Accept" cls="call-accept call-green call-bounce" onClick={accept}>{c.video?<I d="M15 10l5-3v10l-5-3M4 7h11v10H4z" f/>:<I d={PH} f/>}</Btn></div></div>
   :c.st==='over'?null:<div className="call-controls flex items-start justify-center gap-5 max-w-[420px] mx-auto">
     {<Btn t="speaker" label={ui.spk?'Mute speaker':'Unmute speaker'} on={ui.spk} cls={`call-speaker ${ui.spk?'call-glass':'bg-white text-black'}`} onClick={speaker}><I d={ui.spk?'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12':'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6'}/></Btn>}
     {c.video&&<Btn t="camera" label={ui.cam?'Turn camera off':'Turn camera on'} on={!ui.cam} cls={`call-cam ${ui.cam?'call-glass':'bg-white text-black'}`} onClick={toggleCam} dis={!R.current.local?.getVideoTracks().length}><I d={ui.cam?'M15 10l5-3v10l-5-3M4 7h11v10H4z':'M15 10l5-3v10l-5-3M4 7h11v10H4zM3 3l18 18'}/></Btn>}
     {c.video&&<Btn t="flip" label="Flip camera" cls="call-flip call-glass" onClick={flip} dis={!ui.cam}><I d="M4 8h3l2-2h6l2 2h3v11H4zM9 13a3 3 0 015-2.2M15 13a3 3 0 01-5 2.2M14 9.5v1.5h-1.5M10 16.5V15h1.5"/></Btn>}
     <Btn t="mute" label={ui.mute?'Unmute':'Mute'} on={ui.mute} cls={`call-mute ${ui.mute?'bg-white text-black':'call-glass'}`} onClick={toggleMute}><I d={ui.mute?'M9 9v3a3 3 0 005 2.2M15 9.3V6a3 3 0 00-5.9-.7M19 11a7 7 0 01-1.2 3.9M5 11a7 7 0 0011.3 5.5M12 18v3M3 3l18 18':'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM19 11a7 7 0 01-14 0M12 18v3'}/></Btn>
     <Btn t="end" label="End call" cls="call-end call-red" onClick={()=>hang()}><span className="rotate-[135deg]"><I d={PH} f/></span></Btn></div>}
  </div></div>}
