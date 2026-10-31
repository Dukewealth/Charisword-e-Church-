// v33.1: while the Live/Movies player is open the page underneath must never move: no scroll, no pull-to-refresh,
// no swipe gesture closing the player. Only scroll containers explicitly marked [data-scroll] (the live chat list) may pan.
let n=0,y=0,undo=null;
const allowed=t=>{const s=t?.closest?.('[data-scroll]');return s&&s.scrollHeight>s.clientHeight+1?s:null};
export function lockScroll(){if(n++===0){const h=document.documentElement,b=document.body;y=scrollY;
  h.classList.add('cw-lock');const prev=b.style.cssText;b.style.cssText+=`;position:fixed;top:-${y}px;left:0;right:0;width:100%;overflow:hidden`;
  let y0=0;const ts=e=>{y0=e.touches[0]?.clientY||0};
  const tm=e=>{if(e.touches.length>1)return;const s=allowed(e.target);if(!s){if(e.cancelable)e.preventDefault();return}
   const dy=(e.touches[0]?.clientY||0)-y0;if((dy>0&&s.scrollTop<=0)||(dy<0&&s.scrollTop+s.clientHeight>=s.scrollHeight-1)){if(e.cancelable)e.preventDefault()}};
  const wh=e=>{if(!allowed(e.target)&&e.cancelable)e.preventDefault()};
  document.addEventListener('touchstart',ts,{passive:true});document.addEventListener('touchmove',tm,{passive:false});document.addEventListener('wheel',wh,{passive:false});
  undo=()=>{h.classList.remove('cw-lock');b.style.cssText=prev;scrollTo(0,y);document.removeEventListener('touchstart',ts);document.removeEventListener('touchmove',tm);document.removeEventListener('wheel',wh)}}
 let done=false;return()=>{if(done)return;done=true;if(--n===0){undo?.();undo=null}}}
