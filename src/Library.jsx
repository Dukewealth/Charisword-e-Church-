// Grow › Library: books (PDF/EPUB) from @cwdigilibraryofficial, mirrored to R2 by scripts/podsync. Netflix-style shelves + in-app reader.
import {lazy,Suspense,useEffect,useMemo,useState,useSyncExternalStore} from 'react';
const Reader=lazy(()=>import('./Reader.jsx'));
// ---- reading positions (local only)
const POS='cw-book-pos';
export const bookPos=()=>{try{return JSON.parse(localStorage.getItem(POS))||{}}catch(e){return {}}};
export function saveBookPos(id,p){try{const a=bookPos();a[id]={...(a[id]||{}),...p,at:Date.now()};const k=Object.keys(a);if(k.length>200)k.sort((x,y)=>a[x].at-a[y].at).slice(0,k.length-200).forEach(x=>delete a[x]);localStorage.setItem(POS,JSON.stringify(a))}catch(e){/* storage full / private mode */}}
// ---- open/read store (shared by Library shelves and global search)
let cur=null;const ls=new Set();const emit=()=>ls.forEach(f=>f());
export const lib={open:b=>{cur={b,read:false};emit()},read:b=>{cur={b,read:true};emit()},close:()=>{cur=null;emit()}};
const useLib=()=>useSyncExternalStore(f=>{ls.add(f);return()=>ls.delete(f)},()=>cur);
const I=({d,c='w-5 h-5'})=><svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>;
const BOOK='M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM4 19.5A2.5 2.5 0 006.5 22H20v-5',SEARCH='M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4';
const size=n=>n>=1e6?(n/1e6).toFixed(1)+' MB':n>0?Math.max(1,Math.round(n/1e3))+' KB':'';
const date=t=>t?new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
export const progress=(b,p=bookPos()[b.id])=>p?(p.pct!=null?p.pct:p.page&&(p.pages||b.pages)?p.page/(p.pages||b.pages):0):0;
const meta=b=>[b.format?.toUpperCase(),b.pages?b.pages+' pages':null,size(b.size)].filter(Boolean).join(' · ');
// cover: real image, or a typographic cover so a missing image never looks broken
export function Cover({b,c=''}){const [bad,setBad]=useState(false);if(b.cover&&!bad)return <img src={b.cover} alt="" loading="lazy" onError={()=>setBad(true)} className={`object-cover ${c}`}/>;
 return <div className={`book-gen relative overflow-hidden bg-[linear-gradient(160deg,#2a1a10,#121316_70%)] ${c}`}><div className="absolute inset-x-0 top-0 h-1/2 bg-[radial-gradient(circle_at_30%_0%,#ff9a3c55,transparent_70%)]"/><div className="absolute left-0 inset-y-0 w-[6%] bg-black/30"/>
  <div className="relative h-full flex flex-col justify-between p-[9%]"><div className="text-[clamp(9px,1.6vw,15px)] font-bold leading-tight line-clamp-4 uppercase tracking-wide">{b.title}</div><div className="text-[clamp(7px,1vw,10px)] text-brand font-semibold truncate">{b.author||'Charisword'}</div></div></div>}
function BookCard({b,w='w-[118px] md:w-[148px]'}){const p=progress(b);return <button onClick={()=>lib.open(b)} title={b.title} className={`book-card group shrink-0 ${w} snap-start text-left`}>
 <div className="relative aspect-[2/3] rounded-lg overflow-hidden shadow-xl ring-1 ring-white/[.06] group-hover:ring-white/25 transition group-hover:-translate-y-1"><Cover b={b} c="w-full h-full group-hover:scale-[1.04] transition duration-500"/>
  <span className="absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/65 tracking-wide">{(b.format||'pdf').toUpperCase()}</span>
  {p>0.01&&<div className="absolute inset-x-0 bottom-0 h-[3px] bg-black/50"><div className="h-full grad" style={{width:Math.min(100,p*100)+'%'}}/></div>}</div>
 <div className="mt-2 text-[12px] font-semibold leading-snug line-clamp-2">{b.title}</div><div className="text-[11px] text-white/60 truncate mt-0.5">{b.author||'Charisword'}</div></button>}
function BRow({title,list}){if(!list.length)return null;return <section className="book-row mt-7"><h2 className="sec-h text-[15px] font-semibold tracking-[-.01em] mb-3">{title} <span className="text-white/60 font-normal text-[12px]">{list.length}</span></h2><div className="flex gap-3 md:gap-4 overflow-x-auto noscroll snap-x pb-1">{list.map(b=><BookCard key={b.id} b={b}/>)}</div></section>}
function Hero({b}){const p=progress(b);return <div className="lib-hero relative mt-4 rounded-2xl overflow-hidden h-[300px] md:h-[340px] bg-black">
 {b.cover&&<img src={b.cover} alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-55"/>}<div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-black/10"/>
 <div className="relative h-full flex items-center gap-5 md:gap-7 p-5 md:p-8"><button onClick={()=>lib.open(b)} aria-label={'Details: '+b.title} className="h-[210px] md:h-full aspect-[2/3] shrink-0 rounded-lg overflow-hidden shadow-2xl ring-1 ring-white/10"><Cover b={b} c="w-full h-full"/></button>
  <div className="min-w-0 max-w-md"><div className="text-[11px] font-bold text-brand tracking-wide">NEW IN THE LIBRARY</div><h2 className="text-[19px] md:text-[28px] font-bold leading-tight mt-1 line-clamp-3">{b.title}</h2><div className="text-[12.5px] text-white/70 mt-1 truncate">{b.author||'Charisword'}</div>
   <div className="text-[12px] text-white/60 mt-1">{[b.category,meta(b)].filter(Boolean).join(' · ')}</div>
   <div className="mt-4 flex flex-wrap gap-2"><button onClick={()=>lib.read(b)} className="h-9 px-5 rounded-xl grad text-black text-[12px] font-semibold inline-flex items-center gap-1.5"><I d={BOOK} c="w-4 h-4"/>{p>0.01?`Continue · ${Math.round(p*100)}%`:'Read now'}</button><button onClick={()=>lib.open(b)} className="h-9 px-4 rounded-xl bg-white/10 text-[12px] font-semibold">Details</button></div></div></div></div>}
function Empty({ch,err,loading}){return <div className="lib-empty mt-6 rounded-2xl overflow-hidden relative bg-[radial-gradient(circle_at_20%_0%,#ff9a3c33,#1c1d21_60%)] ring-1 ring-white/[.06] p-6 md:p-10 text-center">
 <div className="flex justify-center gap-2">{[0,1,2].map(i=><div key={i} className={`w-12 md:w-14 aspect-[2/3] rounded-md bg-white/[.07] ring-1 ring-white/10 ${i===1?'-translate-y-2':''} ${loading?'animate-pulse':''}`}/>)}</div>
 <div className="mt-4 text-[16px] font-semibold">{ch.title||'Charisword Digital Library'}</div>{ch.subs&&<div className="text-[12px] text-white/50 mt-0.5">{ch.subs}</div>}
 <div className="mt-3 text-[12px] text-white/65 max-w-sm mx-auto">{loading?'Loading the library…':err?'The library is unavailable right now. Please try again later.':'Ministerial books are being connected and will appear here automatically — read them right inside the app.'}</div></div>}
const groups=(bs,k)=>[...bs.reduce((m,b)=>b[k]?m.set(b[k],[...(m.get(b[k])||[]),b]):m,new Map())].filter(([,v])=>v.length>=2).sort((a,b)=>b[1].length-a[1].length);
export function LibraryView({data}){const bs=useMemo(()=>data.books||[],[data.books]);const ch=data.library_channel||{};useLib();
 const [q,setQ]=useState('');const t=q.trim().toLowerCase();const words=t?t.split(/\s+/):[];
 const [pick]=useState(()=>{const n=+sessionStorage.getItem('cw-lib-hero')||0;try{sessionStorage.setItem('cw-lib-hero',String(n+1))}catch(e){/* */}return n});
 if(!data.loaded)return <Empty ch={ch} loading/>;if(!bs.length)return <Empty ch={ch} err={data.err}/>;
 const pos=bookPos();const cont=bs.filter(b=>pos[b.id]).sort((a,b)=>pos[b.id].at-pos[a.id].at);const hero=bs[pick%Math.min(5,bs.length)];
 const found=words.length?bs.filter(b=>{const h=(b.title+' '+b.author+' '+b.category+' '+b.caption).toLowerCase();return words.every(w=>h.includes(w))}):null;
 return <div className="library">
  <div className="mt-4 flex items-center gap-2 h-10 rounded-full border border-white/15 px-4 text-white/60 focus-within:border-white/35"><I d={SEARCH} c="w-4 h-4"/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search books, authors, topics" aria-label="Search the library" className="bg-transparent outline-none text-[12px] flex-1 text-white min-w-0"/>{q&&<button onClick={()=>setQ('')} aria-label="Clear search" className="text-white/50 hover:text-white">✕</button>}</div>
  {found?<section className="mt-6"><h2 className="sec-h text-[15px] font-semibold tracking-[-.01em] mb-3">Results <span className="text-white/60 font-normal">{found.length}</span></h2>{found.length?<div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">{found.map(b=><BookCard key={b.id} b={b} w="w-full"/>)}</div>:<div className="mt-10 text-center text-white/50 text-[12px]">No books match “{q.trim()}”.</div>}</section>
  :<><Hero b={hero}/><BRow title="Continue reading" list={cont}/><BRow title="Latest" list={bs.slice(0,20)}/>
   {groups(bs,'author').slice(0,6).map(([n,v])=><BRow key={'a'+n} title={'By '+n} list={v}/>)}{groups(bs,'category').slice(0,6).map(([n,v])=><BRow key={'c'+n} title={n} list={v}/>)}
   <section className="mt-8"><h2 className="sec-h text-[15px] font-semibold tracking-[-.01em] mb-3">All books <span className="text-white/60 font-normal">{bs.length}</span></h2><div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">{bs.map(b=><BookCard key={b.id} b={b} w="w-full"/>)}</div></section>
   <p className="mt-8 text-[11px] text-white/60">{bs.length} books · {ch.title||'Charisword Digital Library'}</p></>}</div>}
function BookSheet({b}){useEffect(()=>{const f=k=>k.key==='Escape'&&lib.close();addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[]);const p=progress(b);
 return <div onClick={lib.close} className="book-sheet fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center"><div role="dialog" aria-modal="true" aria-label={b.title} onClick={x=>x.stopPropagation()} className="fade relative w-full md:max-w-[560px] max-h-[90vh] overflow-y-auto noscroll rounded-t-2xl md:rounded-2xl bg-[#1c1d21] ring-1 ring-white/10" style={{paddingBottom:'env(safe-area-inset-bottom)'}}>
  <div className="relative h-[150px] overflow-hidden">{b.cover&&<img src={b.cover} alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-60"/>}<div className="absolute inset-0 bg-gradient-to-t from-[#1c1d21] to-black/30"/></div>
  <button onClick={lib.close} aria-label="Close" className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 grid place-items-center z-10">✕</button>
  <div className="px-5 pb-6 -mt-24 relative flex gap-4"><div className="w-[110px] md:w-[130px] shrink-0 aspect-[2/3] rounded-lg overflow-hidden shadow-2xl ring-1 ring-white/10"><Cover b={b} c="w-full h-full"/></div>
   <div className="min-w-0 pt-16 md:pt-20"><div className="text-[11px] text-brand font-semibold">{[b.category,b.format?.toUpperCase()].filter(Boolean).join(' · ')}</div><h3 className="text-[16px] md:text-[18px] font-semibold leading-snug mt-0.5">{b.title}</h3><div className="text-[12px] text-white/60 mt-0.5">{b.author||'Charisword'}</div></div></div>
  <div className="px-5 pb-6 -mt-2"><div className="text-[12px] text-white/60">{[meta(b),date(b.date)].filter(Boolean).join(' · ')}</div>
   <div className="mt-4 flex items-center gap-2"><button autoFocus onClick={()=>lib.read(b)} className="h-10 px-6 rounded-xl grad text-black text-[12px] font-semibold inline-flex items-center gap-1.5"><I d={BOOK} c="w-4 h-4"/>{p>0.01?`Continue reading · ${Math.round(p*100)}%`:'Read now'}</button></div>
   {p>0.01&&<div className="mt-3 h-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full grad" style={{width:Math.min(100,p*100)+'%'}}/></div>}
   {b.caption&&<p className="mt-4 text-[12px] text-white/70 whitespace-pre-line leading-relaxed">{b.caption}</p>}</div></div></div>}
// rendered once at app level: the detail sheet and the (lazy) reader
export function BookHost(){const s=useLib();if(!s)return null;
 if(!s.read)return <BookSheet b={s.b}/>;
 return <Suspense fallback={<div className="fixed inset-0 z-[95] bg-[#0f1012] grid place-items-center text-[12px] text-white/60">Opening book…</div>}><Reader book={s.b} onClose={()=>lib.open(s.b)}/></Suspense>}
