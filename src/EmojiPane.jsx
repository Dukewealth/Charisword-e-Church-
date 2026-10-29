// v29: full emoji picker (emoji-picker-element: categories, search, recents, skin tones) + the church sticker set.
// Lazy-loaded; emoji data is self-hosted at /emoji/data.json (no CDN) and cached by the picker in IndexedDB.
import {useEffect,useRef,useState} from 'react';import {Picker} from 'emoji-picker-element';import {STICKERS} from './emoji.js';
export default function EmojiPane({onPick,onSticker,cols=8,start='emoji'}){const host=useRef();const pick=useRef(onPick);pick.current=onPick;const [tab,setTab]=useState(onSticker?start:'emoji');
 useEffect(()=>{if(tab!=='emoji'||!host.current)return;const p=new Picker({dataSource:'/emoji/data.json',locale:'en'});p.classList.add('dark','cw-emoji');p.style.setProperty('--num-columns',cols);
  const f=e=>{const u=e.detail?.unicode;if(u){try{navigator.vibrate?.(6)}catch(x){}pick.current(u)}};p.addEventListener('emoji-click',f);host.current.appendChild(p);
  return()=>{p.removeEventListener('emoji-click',f);p.remove()}},[tab,cols]);
 return <div className="emoji-pane flex flex-col h-full min-h-0">
  {onSticker&&<div role="tablist" aria-label="Emoji or stickers" className="emoji-tabs flex gap-1 p-1 mx-2 mt-2 rounded-full bg-white/[.06] shrink-0">{[['emoji','Emoji'],['stickers','Stickers']].map(([k,l])=><button key={k} type="button" role="tab" aria-selected={tab===k} onClick={()=>setTab(k)} className={`emoji-tab emoji-tab-${k} flex-1 h-8 rounded-full text-[12.5px] font-semibold transition ${tab===k?'grad text-black':'text-white/65 hover:text-white'}`}>{l}</button>)}</div>}
  {tab==='emoji'?<div ref={host} className="emoji-host flex-1 min-h-0"/>
  :<div className="sticker-grid flex-1 min-h-0 overflow-y-auto noscroll grid grid-cols-4 gap-2 p-3 content-start">{STICKERS.map(([id,l])=><button key={id} type="button" onClick={()=>onSticker(id)} aria-label={`Send sticker: ${l}`} title={l} className={`sticker sticker-${id} bm-press rounded-2xl p-1 hover:bg-white/[.06] active:scale-95 transition`}><img src={`/stickers/${id}.svg`} alt={l} className="w-full aspect-square" draggable={false}/></button>)}</div>}
 </div>}
