import {useRef,useState} from 'react';import {useProfile} from './profile.js';import {uploadPhoto,removePhoto,isCustom} from './avatar.js';import {initials} from './name.js';
const cam='M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2zM12 17a4 4 0 100-8 4 4 0 000 8z';
const Ic=({d,c='w-3.5 h-3.5'})=><svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>;
// Avatar with graceful fallback to the initial if an image fails (e.g. a removed photo on an old message).
// v29: gentle per-person colour (used by the Brethren theme; elsewhere the neutral grey stays).
const AVC=['#5B6CF0','#1F8F84','#C0567A','#B86A12','#7C5CDB','#0E86AD','#A84E98','#4D8B3A'];const avC=n=>{let h=0;for(const c of String(n||''))h=(h*31+c.charCodeAt(0))>>>0;return AVC[h%AVC.length]};
export function Avatar({src,name,s=36,cls=''}){const [bad,setBad]=useState(null);const ok=src&&bad!==src;
 return ok?<img src={src} alt="" onError={()=>setBad(src)} className={`rounded-full object-cover shrink-0 ${cls}`} style={{width:s,height:s}}/>:<span aria-hidden="true" className={`initials rounded-full grid place-items-center font-semibold text-white/85 bg-[#3a3b42] shrink-0 select-none ${cls}`} style={{width:s,height:s,fontSize:Math.round(s*.38),'--av-c':avC(name)}}>{name?initials(name):<svg viewBox="0 0 24 24" style={{width:s*.55,height:s*.55}} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 12a4 4 0 100-8 4 4 0 000 8zM5 21a7 7 0 0114 0"/></svg>}</span>}
// usePhoto: hidden file input + busy state, shared by Settings and the Brethren self panel.
export function usePhoto(say){const ref=useRef(null);const [busy,setBusy]=useState(false);
 const pick=()=>{if(!busy)ref.current?.click()};
 const onFile=async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setBusy(true);try{await uploadPhoto(f);say?.('Profile photo updated')}catch(err){say?.(err.message||'Upload failed')}finally{setBusy(false)}};
 const remove=async()=>{setBusy(true);try{await removePhoto();say?.('Profile photo removed')}catch(err){say?.(err.message||'Could not remove photo')}finally{setBusy(false)}};
 const input=<input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif" onChange={onFile} className="hidden photo-input" aria-hidden="true" tabIndex={-1}/>;
 return {pick,remove,busy,input}}
export function PhotoEdit({say,s=64}){const p=useProfile();const ph=usePhoto(say);
 return <div className="flex flex-col items-center gap-2 shrink-0">{ph.input}
  <button type="button" onClick={ph.pick} aria-label="Change profile photo" className="photo-btn group relative rounded-full ring-2 ring-brand" style={{width:s,height:s}}>
   <Avatar src={p.av} name={p.name} s={s}/><span className="absolute inset-0 rounded-full bg-black/55 grid place-items-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition"><Ic d={cam} c="w-5 h-5"/></span>
   <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full grad text-black grid place-items-center ring-2 ring-ink">{ph.busy?<span className="w-3 h-3 rounded-full border-2 border-black/70 border-t-transparent animate-spin"/>:<Ic d={cam}/>}</span></button>
  {isCustom(p.av)&&<button type="button" onClick={ph.remove} disabled={ph.busy} className="remove-photo text-[10px] text-white/45 hover:text-brand disabled:opacity-40">Remove photo</button>}</div>}
export {cam,Ic};
