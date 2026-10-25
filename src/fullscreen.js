// Auto-fullscreen when the user explicitly plays a title. Must be called synchronously from the play gesture.
// iOS (no element fullscreen for non-video): immersive full-viewport fallback via the `cw-immersive` class.
const de=()=>document.documentElement;
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
const req=el=>(el.requestFullscreen||el.webkitRequestFullscreen)?.call(el,{navigationUI:'hide'});
export function enterPlayback(){const el=de();el.classList.add('cw-immersive');
 try{if(!fsEl()&&(el.requestFullscreen||el.webkitRequestFullscreen)){const p=req(el);
  Promise.resolve(p).then(()=>{const o=screen.orientation;if(o?.lock&&matchMedia('(pointer: coarse)').matches)o.lock('landscape').catch(()=>{})}).catch(()=>{})}}catch(e){}
 setTimeout(()=>window.scrollTo(0,1),50)}
export function exitPlayback(){const el=de();el.classList.remove('cw-immersive');try{screen.orientation?.unlock?.()}catch(e){}
 try{if(fsEl())(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)?.catch?.(()=>{})}catch(e){}}
