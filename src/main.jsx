import './pwa.js';import './sound.js';import React,{lazy,Suspense} from 'react';import {createRoot} from 'react-dom/client';import App from './App.jsx';import Intro from './Intro.jsx';import CallLayer from './Call.jsx';import Net from './Net.jsx';import './index.css';

// v34: YouTube OAuth popup lands on /?ytc=<status>: hand the result to the opener and close; same-tab fallback shows a toast.
{const q=new URLSearchParams(location.search);const yc=q.get('ytc');if(yc&&/^[a-z]{2,12}$/.test(yc)){q.delete('ytc');history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q:''));
 let sent=false;try{if(window.opener&&window.opener.location.origin===location.origin){window.opener.postMessage({cw:'ytc',s:yc},location.origin);sent=true;window.close()}}catch(e){/* cross-origin opener */}
 if(!sent)import('./mylist.js').then(m=>m.toast(yc==='ok'?'YouTube connected':'YouTube not connected',yc==='ok'?'Your live-chat messages will also appear on YouTube.':'You can try again from the live chat.'))}}
// v34: low-power devices (≤2 GB RAM or Data Saver) skip backdrop blur (solid glass fallback)
try{if((navigator.deviceMemory&&navigator.deviceMemory<=2)||navigator.connection?.saveData)document.documentElement.classList.add('cw-lite')}catch(e){/* ignore */}
const Admin=lazy(()=>import('./Admin.jsx'));const isAdmin=/^\/admin\/?$/.test(location.pathname);
class Root extends React.Component{constructor(p){super(p);this.state={e:null}}static getDerivedStateFromError(e){return {e}}componentDidCatch(e){console.error('App crashed',e)}render(){return this.state.e?React.createElement('div',{style:{minHeight:'100vh',display:'grid',placeItems:'center',background:'#141416',color:'#fff',font:'14px system-ui',textAlign:'center'}},React.createElement('div',null,'Something went wrong.',React.createElement('br'),React.createElement('button',{onClick:()=>location.reload(),style:{marginTop:12,padding:'8px 18px',borderRadius:99,background:'#ff9f0a',border:0,fontWeight:600}},'Reload'))):this.props.children}}
createRoot(document.getElementById('root')).render(isAdmin?<Suspense fallback={null}><Admin/></Suspense>:<Root><App/><CallLayer/><Net/><Intro/></Root>);
// v29: one launch screen only — the static #boot backdrop in index.html is the intro's first frame; drop it once React has painted.
requestAnimationFrame(()=>requestAnimationFrame(()=>{const b=document.getElementById('boot');if(!b)return;b.classList.add('gone');setTimeout(()=>b.remove(),260)}));
