import {useEffect,useRef} from 'react';import {loadAPI} from './Landing.jsx';import {startSound,forget,loud,isUnlocked,pushQuality} from './sound.js';
// YouTube player that always attempts sound (see sound.js). vars = extra playerVars.
export default function YTPlayer({onState,onPlayer,onTitle,id,vars={},className='w-full h-full',title='player',onFail}){const box=useRef();
 useEffect(()=>{let dead=false,p=null;const el=document.createElement('div');el.className='w-full h-full';box.current.appendChild(el);
  loadAPI().then(()=>{if(dead)return;p=new window.YT.Player(el,{videoId:id,width:'100%',height:'100%',host:'https://www.youtube.com',
   playerVars:{autoplay:1,mute:0,playsinline:1,rel:0,modestbranding:1,origin:location.origin,...vars},
   events:{onReady:e=>{if(dead)return;if(title==='hero')window.__hero=e.target;onPlayer?.(e.target);startSound(e.target)},onStateChange:e=>{try{onState?.(e.data)}catch(x){}if(e.data===1){pushQuality(e.target);if(isUnlocked())loud(e.target);try{const t=e.target.getVideoData?.().title;t&&onTitle?.(t)}catch(x){}}},onError:()=>onFail?.()}});
   try{const f=p.getIframe?.();f&&(f.title=title,f.setAttribute('allow','autoplay; encrypted-media; picture-in-picture; fullscreen'),f.tabIndex=vars.controls===0?-1:0)}catch(x){}}).catch(()=>onFail?.());
  return()=>{dead=true;if(p){forget(p);try{p.destroy()}catch(x){}}el.remove()}},[id]); // eslint-disable-line react-hooks/exhaustive-deps -- intentional: (re)create player/timers only on these keys; latest callbacks read via refs/props at call time
 return <div ref={box} className={className}/>}
