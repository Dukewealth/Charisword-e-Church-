// v34: YouTube-style action row — segmented Like | Dislike (no public dislike count), Comment, Share.
// Votes are optimistic and stored server-side (one per member/device); comments are app-side threads.
import {useEffect,useRef,useState} from 'react';import {ThumbsUp,ThumbsDown,Forward,MessageSquareText,X,SendHorizontal,Trash2} from 'lucide-react';
import {api} from './chatapi.js';import {useProfile,getProfile} from './profile.js';import {Avatar} from './Photo.jsx';import {Rich} from './chatkit.jsx';
export const fmtCount=n=>n<1000?String(n):n<1e6?(n/1e3).toFixed(n<1e4?1:0).replace(/\.0$/,'')+'K':(n/1e6).toFixed(1).replace(/\.0$/,'')+'M';
const ago=t=>{const s=(Date.now()-t)/1000;return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':s<86400?Math.floor(s/3600)+'h ago':s<2592000?Math.floor(s/86400)+'d ago':new Date(t).toLocaleDateString()};
export const shareUrl=vid=>`${location.origin}/?watch=${vid}`;
export default function ActionRow({vid,title='',live=false,onComment,className=''}){
 const [st,setSt]=useState({l:0,c:0,mine:0,ok:false});const [pop,setPop]=useState('');const [note,setNote]=useState('');const busy=useRef(0);const nt=useRef();
 useEffect(()=>{if(!vid)return;let dead=false;fetch(`/api/chat?a=rx&v=${vid}&d=${getProfile().uid}`,{cache:'no-store'}).then(r=>r.json()).then(j=>{if(!dead&&!j.error)setSt({l:j.l,c:j.c,mine:j.mine,ok:true})}).catch(()=>{});
  const f=e=>{if(e.detail?.v===vid)setSt(s=>({...s,c:Math.max(0,s.c+e.detail.d)}))};addEventListener('cw-cmt',f);return()=>{dead=true;removeEventListener('cw-cmt',f)}},[vid]);
 useEffect(()=>()=>clearTimeout(nt.current),[]);
 const say=m=>{setNote(m);clearTimeout(nt.current);nt.current=setTimeout(()=>setNote(''),2200)};
 const cast=async s=>{const prev=st;const n=prev.mine===s?0:s;const l=prev.l-(prev.mine===1?1:0)+(n===1?1:0);setSt({...prev,l,mine:n});if(n)setPop(n===1?'up':'down');setTimeout(()=>setPop(''),450);
  const my=++busy.current;try{const j=await api('vote',{body:{v:vid,s:String(n)}});if(my===busy.current)setSt(x=>({...x,l:j.l,mine:j.mine}))}catch(e){if(my===busy.current){setSt(prev);say(e.status===429?'Slow down a little':'Couldn’t save — try again')}}};
 const share=async()=>{const url=shareUrl(vid);try{if(navigator.share){await navigator.share({title:title||'Charisword e-Church',text:title,url});return}}catch(e){if(e?.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);say('Link copied')}catch(e){say(url)}};
 return <div className={`ar ${className}`} role="group" aria-label="Video actions" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <div className="ar-seg">
   <button type="button" className={`${st.mine===1?'ar-on':''} ${pop==='up'?'ar-pop':''}`} aria-pressed={st.mine===1} aria-label={`Like${st.l?` (${st.l})`:''}`} onClick={()=>cast(1)}><ThumbsUp fill={st.mine===1?'currentColor':'none'} strokeWidth={1.9}/><span className="tabular-nums">{st.ok&&st.l>0?fmtCount(st.l):'Like'}</span></button>
   <span className="ar-div" aria-hidden="true"/>
   <button type="button" className={`${st.mine===-1?'ar-on':''} ${pop==='down'?'ar-pop':''}`} aria-pressed={st.mine===-1} aria-label="Dislike" title="Dislike" onClick={()=>cast(-1)}><ThumbsDown fill={st.mine===-1?'currentColor':'none'} strokeWidth={1.9}/><span className="ar-rl">Dislike</span></button>
  </div>
  <button type="button" className="ar-pill" onClick={onComment} aria-label={live?'Open live chat':'Comments'}><MessageSquareText strokeWidth={1.9}/><span>{live?'Chat':st.c?fmtCount(st.c):'Comment'}</span></button>
  <button type="button" className="ar-pill" onClick={share} aria-label="Share"><Forward strokeWidth={1.9}/><span>Share</span></button>
  <span className={`ar-note ${note?'on':''}`} role="status" aria-live="polite">{note}</span>
 </div>}

export function Comments({vid,title,onClose,onJoin}){const p=useProfile();const [items,setItems]=useState(null);const [text,setText]=useState('');const [err,setErr]=useState('');const [sending,setSending]=useState(false);const list=useRef();const inp=useRef();
 useEffect(()=>{let dead=false;fetch(`/api/chat?a=cmts&v=${vid}`,{cache:'no-store'}).then(r=>r.json()).then(j=>{if(!dead)setItems(j.items||[])}).catch(()=>{if(!dead){setItems([]);setErr('Comments are unavailable right now')}});return()=>{dead=true}},[vid]);
 useEffect(()=>{const k=e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}};addEventListener('keydown',k,true);return()=>removeEventListener('keydown',k,true)},[onClose]);
 const post=async e=>{e.preventDefault();const t=text.trim();if(!t||sending)return;setSending(true);setErr('');
  const tmp={id:'tmp'+Date.now(),uid:p.uid,name:p.name,av:p.av,text:t,ts:Date.now(),pending:true};setItems(x=>[...(x||[]),tmp]);setText('');requestAnimationFrame(()=>list.current?.scrollTo({top:1e9,behavior:'smooth'}));
  try{const j=await api('cmpost',{body:{v:vid,text:t}});setItems(x=>x.map(m=>m.id===tmp.id?j.item:m));dispatchEvent(new CustomEvent('cw-cmt',{detail:{v:vid,d:1}}))}catch(x){setItems(a=>a.filter(m=>m.id!==tmp.id));setText(t);setErr(x.message||'Couldn’t post — try again')}finally{setSending(false)}};
 const del=async m=>{setItems(x=>x.filter(y=>y.id!==m.id));try{await api('cmdel',{body:{v:vid,id:m.id}});dispatchEvent(new CustomEvent('cw-cmt',{detail:{v:vid,d:-1}}))}catch(x){setItems(a=>[...a,m].sort((a,b)=>a.ts-b.ts));setErr(x.message)}};
 const n=items?.length||0;
 return <div className="cm-wrap" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <button type="button" className="cm-scrim" aria-label="Close comments" onClick={onClose}/>
  <section className="cm-sheet glass-strong" role="dialog" aria-modal="true" aria-label="Comments">
   <div className="cm-grab" aria-hidden="true"/>
   <header className="cm-head"><h2>Comments <span className="text-white/50 font-medium tabular-nums">{n?fmtCount(n):''}</span></h2><button type="button" onClick={onClose} aria-label="Close" className="cm-x"><X className="w-5 h-5"/></button></header>
   <div ref={list} data-scroll="" className="cm-list">
    {items===null?<div className="cm-skel" aria-label="Loading comments">{[0,1,2].map(i=><div key={i}><span/><p><i/><i/></p></div>)}</div>
    :!n?<div className="cm-empty"><MessageSquareText className="w-8 h-8 text-white/30"/><b>No comments yet</b><span>Be the first to share what blessed you{title?` in “${title.slice(0,60)}”`:''}.</span></div>
    :items.map(m=><article key={m.id} className={`cm-item cw-rise ${m.pending?'opacity-60':''}`}><Avatar src={m.av} name={m.name} s={34}/><div className="min-w-0 flex-1"><div className="cm-meta"><b>{m.uid===p.uid?'You':m.name}</b><time>{ago(m.ts)}</time></div><div className="cm-text"><Rich t={m.text}/></div></div>{m.uid===p.uid&&!m.pending&&<button type="button" className="cm-del" aria-label="Delete comment" onClick={()=>del(m)}><Trash2 className="w-4 h-4"/></button>}</article>)}
   </div>
   {err&&<div className="cm-err" role="alert">{err}</div>}
   {p.joined?<form className="cm-form" onSubmit={post}><Avatar src={p.av} name={p.name} s={30}/><input ref={inp} value={text} onChange={e=>setText(e.target.value.slice(0,500))} placeholder="Add a comment…" aria-label="Add a comment" maxLength={500} enterKeyHint="send"/><button type="submit" disabled={!text.trim()||sending} aria-label="Post comment" className="cm-send"><SendHorizontal className="w-5 h-5"/></button></form>
   :<div className="cm-form"><button type="button" className="cm-join grad" onClick={onJoin}>Join Brethren to comment</button></div>}
  </section></div>}
