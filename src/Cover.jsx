import {useRef,useLayoutEffect,useState} from 'react';
// True 16:9 cover: fills parent, centred, crops overflow (no letterbox). `scale` overscales (hero chrome crop).
// fit='smart': cover unless that would crop >12% of the picture (very tall/wide screens) — then letterbox (contain).
export function coverSize(cw,ch,scale=1,fit='cover'){if(!cw||!ch)return null;let w,h;const r=cw/ch,A=16/9;const contain=fit==='smart'&&Math.max(r/A,A/r)>1.12;if((r>A)!==contain){w=cw;h=cw*9/16}else{h=ch;w=ch*16/9}return {w:Math.ceil(w*scale)+2,h:Math.ceil(h*scale)+2}}
export default function Cover({fit='cover',scale=1,anchorY=.5,className='',style,children}){const r=useRef();const [s,setS]=useState(null);
 useLayoutEffect(()=>{const p=r.current?.parentElement;if(!p)return;const f=()=>{const b=p.getBoundingClientRect();const n=coverSize(p.clientWidth||b.width,p.clientHeight||b.height,scale,fit);if(n)n.top=Math.round((p.clientHeight-n.h)*anchorY);setS(o=>o&&n&&o.w===n.w&&o.h===n.h&&o.top===n.top?o:n)};f();
  const o=new ResizeObserver(f);o.observe(p);addEventListener('orientationchange',f);return()=>{o.disconnect();removeEventListener('orientationchange',f)}},[scale,anchorY,fit]);
 return <div ref={r} className={`lyt ${className}`} data-cover={s?`${s.w}x${s.h}`:''} style={{...(s?{width:s.w+'px',height:s.h+'px',...(anchorY!==.5?{top:s.top+'px',transform:'translateX(-50%)'}:{})}:{}),...style}}>{children}</div>}
