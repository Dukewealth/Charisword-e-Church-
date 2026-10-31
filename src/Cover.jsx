import {useRef,useLayoutEffect,useState} from 'react';
// True 16:9 cover: fills parent, centred, crops overflow (no letterbox). `scale` overscales (hero chrome crop).
// fit='smart': cover unless that would crop >12% of the picture (very tall/wide screens) — then letterbox (contain).
export function coverSize(cw,ch,scale=1,fit='cover'){if(!cw||!ch)return null;let w,h;const r=cw/ch,A=16/9;const contain=fit==='smart'&&Math.max(r/A,A/r)>1.12;if((r>A)!==contain){w=cw;h=cw*9/16}else{h=ch;w=ch*16/9}return {w:Math.ceil(w*scale)+2,h:Math.ceil(h*scale)+2}}
// min (v33): lay the player out at least `min` CSS px wide (1920) and scale it down, so YouTube's size-based adaptive logic
// is willing to pick 1080p even on small screens. Pointer input still maps through the transform.
// cap (Data Saver): lay the player out at most `cap` CSS px wide and scale it up visually. YouTube's adaptive player picks
// its resolution from the iframe's layout size, so this keeps streams around 480p without breaking adaptive streaming.
export default function Cover({fit='cover',scale=1,anchorY=.5,className='',style,cap=0,min=0,children}){const r=useRef();const [s,setS]=useState(null);
 useLayoutEffect(()=>{const p=r.current?.parentElement;if(!p)return;const f=()=>{const b=p.getBoundingClientRect();const n=coverSize(p.clientWidth||b.width,p.clientHeight||b.height,scale,fit);if(n)n.top=Math.round((p.clientHeight-n.h)*anchorY);setS(o=>o&&n&&o.w===n.w&&o.h===n.h&&o.top===n.top?o:n)};f();
  const o=new ResizeObserver(f);o.observe(p);addEventListener('orientationchange',f);return()=>{o.disconnect();removeEventListener('orientationchange',f)}},[scale,anchorY,fit]);
 return <div ref={r} className={`lyt ${className}`} data-cover={s?`${s.w}x${s.h}`:''} style={{...(s?{width:s.w+'px',height:s.h+'px',...(anchorY!==.5?{top:s.top+'px',transform:'translateX(-50%)'}:{})}:{}),...style}}>{cap&&s&&s.w>cap?<div className="cover-cap" data-cap={cap} style={{width:cap+'px',height:Math.round(cap*s.h/s.w)+'px',transform:`scale(${s.w/cap})`,transformOrigin:'0 0'}}>{children}</div>:!cap&&min&&s&&s.w<min?<div className="cover-hd" data-min={min} style={{width:min+'px',height:Math.round(min*s.h/s.w)+'px',transform:`scale(${s.w/min})`,transformOrigin:'0 0'}}>{children}</div>:children}</div>}
