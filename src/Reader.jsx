// In-app book reader (lazy chunk). PDF via self-hosted pdf.js (legacy build for older phones), EPUB via epub.js.
// Security: pdf.js runs with isEvalSupported:false, no annotation/scripting layer (pdf.sandbox is never loaded);
// EPUB chapters render in epub.js iframes with sandbox="allow-same-origin" only (no allow-scripts / allow-popups),
// which also inherit the app CSP (no inline script) — so scripts inside an EPUB never execute.
import {useCallback,useEffect,useRef,useState} from 'react';import {bookPos,saveBookPos} from './Library.jsx';
const DK='cw-reader-dark';const I=({d,c='w-5 h-5'})=><svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>;
const IC={back:'M15 6l-6 6 6 6',l:'M15 6l-6 6 6 6',r:'M9 6l6 6-6 6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',moon:'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',sun:'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
 fs:'M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3',fsx:'M8 3v3a2 2 0 01-2 2H3M21 8h-3a2 2 0 01-2-2V3M3 16h3a2 2 0 012 2v3M16 21v-3a2 2 0 012-2h3'};
const MAXB=150*1024*1024;const ZMIN=0.6,ZMAX=3;const clampZ=z=>Math.round(Math.min(ZMAX,Math.max(ZMIN,z))*100)/100;
const THEME={dark:{body:{background:'#121316 !important',color:'#e6e3de !important'},'a':{color:'#ff9a3c !important'},'p,li,span,div,h1,h2,h3,h4,h5,h6':{color:'inherit !important'}},
 light:{body:{background:'#f7f3ea !important',color:'#1d1b18 !important'},'a':{color:'#c2410c !important'}}};
export default function Reader({book,onClose}){const root=useRef(),stage=useRef(),cv=useRef(),ep=useRef(),pdf=useRef(null),rend=useRef(null),task=useRef(null);
 const saved=useRef(bookPos()[book.id]||{}).current;const isPdf=book.format!=='epub';
 const [st,setSt]=useState({loading:true,err:null,k:0});const [page,setPage]=useState(Math.max(1,saved.page||1));const [pages,setPages]=useState(0);
 const [zoom,setZoom]=useState(clampZ(saved.zoom||1));const [dark,setDark]=useState(()=>{try{return localStorage.getItem(DK)!=='0'}catch(e){return true}});
 const [fs,setFs]=useState(false);const [chrome,setChrome]=useState(true);const [pct,setPct]=useState(saved.pct||0);const [loc,setLoc]=useState('');const [box,setBox]=useState(0);
 // lock page scroll, track fullscreen + stage size
 useEffect(()=>{const o=document.body.style.overflow;document.body.style.overflow='hidden';const f=()=>setFs(document.fullscreenElement===root.current);document.addEventListener('fullscreenchange',f);
  const ro=new ResizeObserver(()=>setBox(b=>b+1));if(stage.current)ro.observe(stage.current);return()=>{document.body.style.overflow=o;document.removeEventListener('fullscreenchange',f);ro.disconnect();if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}},[]);
 // load
 useEffect(()=>{let dead=false,eb=null;setSt(s=>({...s,loading:true,err:null}));
  (async()=>{const r=await fetch('/api/books/file/'+encodeURIComponent(book.mid||String(book.id).replace(/^b/,'')),{cache:'no-store'});
   if(r.status===404)throw Object.assign(new Error('missing'),{code:404});if(!r.ok)throw new Error('http '+r.status);const f=await r.json();if(!f?.url)throw Object.assign(new Error('missing'),{code:404});
   if(isPdf){const [lib,w]=await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'),import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);lib.GlobalWorkerOptions.workerSrc=w.default;
    const d=await lib.getDocument({url:f.url,isEvalSupported:false,enableXfa:false,wasmUrl:'/pdfjs/wasm/',standardFontDataUrl:'/pdfjs/standard_fonts/',cMapUrl:'/pdfjs/cmaps/',cMapPacked:true,withCredentials:false}).promise;
    if(dead){d.destroy();return}pdf.current=d;setPages(d.numPages);setPage(p=>Math.min(p,d.numPages));setSt(s=>({...s,loading:false}))}
   else{const [{default:ePub},buf]=await Promise.all([import('./epub.js'),fetch(f.url,{credentials:'omit'}).then(x=>{if(!x.ok)throw new Error('file '+x.status);const n=+x.headers.get('content-length')||0;if(n>MAXB)throw new Error('too big');return x.arrayBuffer()})]);
    if(dead)return;eb=ePub(buf);const rd=eb.renderTo(ep.current,{width:'100%',height:'100%',flow:'paginated',spread:'auto',allowScriptedContent:false,allowPopups:false});rend.current=rd;
    rd.themes.register('dark',THEME.dark);rd.themes.register('light',THEME.light);rd.themes.select(dark?'dark':'light');rd.themes.fontSize(Math.round(zoom*100)+'%');
    rd.on('relocated',l=>{const cfi=l?.start?.cfi;const p=eb.locations.length()?eb.locations.percentageFromCfi(cfi):null;if(p!=null)setPct(p);const dp=l?.start?.displayed;setLoc(dp?`${dp.page} / ${dp.total}`:'');saveBookPos(book.id,{cfi,...(p!=null?{pct:p}:{})})});
    rd.on('keydown',e=>keyRef.current?.(e));rd.on('click',()=>setChrome(c=>!c));
    await rd.display(saved.cfi||undefined).catch(()=>rd.display());if(dead)return;setSt(s=>({...s,loading:false}));
    eb.locations.generate(1200).then(()=>{if(dead)return;const c=rd.currentLocation()?.start?.cfi;if(c)setPct(eb.locations.percentageFromCfi(c))}).catch(()=>{})}})()
   .catch(e=>{if(!dead)setSt(s=>({...s,loading:false,err:e.code===404?'missing':'error'}))});
  return()=>{dead=true;task.current?.cancel?.();pdf.current?.destroy?.();pdf.current=null;try{rend.current?.destroy()}catch(e){/* */}rend.current=null;try{eb?.destroy()}catch(e){/* */}}},[book.id,st.k]); // eslint-disable-line react-hooks/exhaustive-deps -- reload only per book / retry
 // PDF: render current page (fit to stage, then zoom), crisp on HiDPI
 useEffect(()=>{const d=pdf.current;if(!isPdf||!d||!cv.current||!stage.current)return;let off=false;
  d.getPage(page).then(pg=>{if(off)return;const v1=pg.getViewport({scale:1});const W=stage.current.clientWidth-16,H=stage.current.clientHeight-16;
   const fit=Math.min(W/v1.width,H/v1.height);const s=Math.max(0.1,fit*zoom);const dpr=Math.min(window.devicePixelRatio||1,2.5);let k=dpr;
   if(v1.width*s*k*v1.height*s*k>16e6)k=Math.sqrt(16e6/(v1.width*s*v1.height*s));const vp=pg.getViewport({scale:s*k});const c=cv.current;
   c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width=Math.floor(vp.width/k)+'px';c.style.height=Math.floor(vp.height/k)+'px';
   task.current?.cancel?.();const t=pg.render({canvasContext:c.getContext('2d',{alpha:false}),viewport:vp,canvas:c});task.current=t;return t.promise}).catch(()=>{});
  saveBookPos(book.id,{page,pages:d.numPages,pct:d.numPages>1?(page-1)/(d.numPages-1):1,zoom});setPct(d.numPages>1?(page-1)/(d.numPages-1):1);
  return()=>{off=true}},[page,zoom,pages,box,isPdf,book.id]);
 // EPUB: zoom = font size, theme
 useEffect(()=>{const r=rend.current;if(!r)return;r.themes.fontSize(Math.round(zoom*100)+'%');saveBookPos(book.id,{zoom})},[zoom,book.id,st.loading]);
 useEffect(()=>{try{localStorage.setItem(DK,dark?'1':'0')}catch(e){/* */}rend.current?.themes.select(dark?'dark':'light')},[dark,st.loading]);
 const next=useCallback(()=>{if(isPdf)setPage(p=>Math.min(p+1,pdf.current?.numPages||p));else rend.current?.next()},[isPdf]);
 const prev=useCallback(()=>{if(isPdf)setPage(p=>Math.max(1,p-1));else rend.current?.prev()},[isPdf]);
 const toggleFs=()=>{if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});else root.current?.requestFullscreen?.().catch(()=>{})};
 const keyRef=useRef();keyRef.current=e=>{const k=e.key;if(['ArrowRight','PageDown',' '].includes(k)){e.preventDefault?.();next()}else if(['ArrowLeft','PageUp'].includes(k)){e.preventDefault?.();prev()}
  else if(k==='+'||k==='=')setZoom(z=>clampZ(z+0.2));else if(k==='-')setZoom(z=>clampZ(z-0.2));else if(k==='f'||k==='F')toggleFs();else if(k==='Escape'&&!document.fullscreenElement)onClose();else if(k==='Home'&&isPdf)setPage(1);else if(k==='End'&&isPdf)setPage(pdf.current?.numPages||1)};
 useEffect(()=>{const f=e=>{if(e.target?.tagName==='INPUT'&&e.target.type!=='range')return;keyRef.current(e)};addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[]);
 // auto-hide controls in fullscreen
 useEffect(()=>{if(!fs||!chrome)return;const t=setTimeout(()=>setChrome(false),3000);return()=>clearTimeout(t)},[fs,chrome,page,pct]);
 const tx=useRef(null);const onTS=e=>{tx.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null};
 const onTE=e=>{const s=tx.current;tx.current=null;if(!s||zoom>1.01)return;const dx=e.changedTouches[0].clientX-s.x,dy=e.changedTouches[0].clientY-s.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)(dx<0?next:prev)()};
 const onTap=e=>{if(!isPdf)return;const r=stage.current.getBoundingClientRect();const x=(e.clientX-r.left)/r.width;if(zoom>1.01){setChrome(c=>!c);return}if(x<.25)prev();else if(x>.75)next();else setChrome(c=>!c)};
 const bg=dark?'bg-[#0f1012]':'bg-[#e9e4da]';const bar=`reader-bar absolute inset-x-0 z-10 flex items-center gap-1.5 px-2 md:px-4 transition-opacity duration-300 ${chrome?'opacity-100':'opacity-0 pointer-events-none'}`;
 const Btn=({d,l,on,dis,c=''})=><button onClick={on} disabled={dis} aria-label={l} title={l} className={`w-9 h-9 shrink-0 rounded-full grid place-items-center hover:bg-white/10 disabled:opacity-30 ${c}`}><I d={d} c="w-[18px] h-[18px]"/></button>;
 const total=isPdf?pages:0;
 return <div ref={root} role="dialog" aria-modal="true" aria-label={'Reading '+book.title} data-dark={dark?'1':'0'} onMouseMove={()=>fs&&!chrome&&setChrome(true)} className={`reader fixed inset-0 z-[95] ${bg} text-white select-none`} style={{paddingTop:'env(safe-area-inset-top)',paddingBottom:'env(safe-area-inset-bottom)'}}>
  <div className={`${bar} top-0 h-12 bg-gradient-to-b from-black/80 to-black/0`} style={{top:'env(safe-area-inset-top)'}}><Btn d={IC.back} l="Close reader" on={onClose}/>
   <div className="min-w-0 flex-1"><div className="text-[12px] font-semibold truncate">{book.title}</div><div className="text-[9.5px] text-white/50 truncate">{book.author||'Charisword'}</div></div>
   <Btn d={IC.minus} l="Zoom out" on={()=>setZoom(z=>clampZ(z-0.2))} dis={zoom<=ZMIN}/><button onClick={()=>setZoom(1)} title="Reset zoom" className="reader-zoom w-11 text-[10.5px] font-semibold text-white/80 tabular-nums">{Math.round(zoom*100)}%</button><Btn d={IC.plus} l="Zoom in" on={()=>setZoom(z=>clampZ(z+0.2))} dis={zoom>=ZMAX}/>
   <Btn d={dark?IC.sun:IC.moon} l={dark?'Light page':'Dark page'} on={()=>setDark(x=>!x)}/><Btn d={fs?IC.fsx:IC.fs} l={fs?'Exit full screen':'Full screen'} on={toggleFs}/></div>
  <div ref={stage} onClick={onTap} onTouchStart={onTS} onTouchEnd={onTE} className={`reader-stage absolute inset-0 ${isPdf?'overflow-auto':'overflow-hidden'} ${chrome||!fs?'pt-12 pb-14':'py-2'}`} style={{touchAction:zoom>1.01?'pan-x pan-y pinch-zoom':'pan-y pinch-zoom'}}>
   {isPdf?<div className="min-h-full min-w-full w-max flex items-center justify-center p-2"><canvas ref={cv} className={`reader-page block shadow-2xl rounded-[2px] bg-white ${dark?'[filter:invert(.9)_hue-rotate(180deg)_brightness(.95)]':''}`}/></div>
   :<div ref={ep} className="reader-epub h-full w-full max-w-[1100px] mx-auto px-3 md:px-8"/>}
   {(st.loading||st.err)&&<div className="absolute inset-0 grid place-items-center text-center px-6">{st.loading?<div><div className="w-8 h-8 mx-auto rounded-full border-2 border-white/15 border-t-brand animate-spin"/><div className="mt-3 text-[12px] text-white/60">Opening book…</div></div>
    :<div><div className="text-[14px] font-semibold">{st.err==='missing'?'This book is not available yet':'Could not open this book'}</div><div className="text-[11.5px] text-white/55 mt-1">{st.err==='missing'?'It is still being added to the library. Please check back soon.':'Check your connection and try again.'}</div>
     <div className="mt-4 flex justify-center gap-2">{st.err!=='missing'&&<button onClick={e=>{e.stopPropagation();setSt(s=>({...s,k:s.k+1}))}} className="h-9 px-4 rounded-xl grad text-black text-[12px] font-semibold">Try again</button>}<button onClick={e=>{e.stopPropagation();onClose()}} className="h-9 px-4 rounded-xl bg-white/10 text-[12px] font-semibold">Back</button></div></div>}</div>}</div>
  <div className={`${bar} bottom-0 h-14 bg-gradient-to-t from-black/85 to-black/0`} style={{bottom:'env(safe-area-inset-bottom)'}}><Btn d={IC.l} l="Previous page" on={prev} dis={isPdf&&page<=1}/>
   {isPdf&&total>1?<input type="range" min="1" max={total} value={page} onChange={e=>setPage(+e.target.value)} aria-label="Page" className="reader-scrub flex-1 accent-[#ff7a1a] h-1"/>
    :<div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden"><div className="h-full grad" style={{width:Math.round(pct*100)+'%'}}/></div>}
   <span className="reader-pos text-[10.5px] text-white/75 tabular-nums w-[74px] text-center">{isPdf?(total?`${page} / ${total}`:''):(loc||`${Math.round(pct*100)}%`)}</span><Btn d={IC.r} l="Next page" on={next} dis={isPdf&&page>=total}/></div></div>}
