import {useRef,useLayoutEffect,useState} from 'react';
// True 16:9 cover: fills parent, centred, crops overflow (no letterbox). `scale` overscales (hero chrome crop).
// fit='smart': cover unless that would crop >12% of the picture (very tall/wide screens) — then letterbox (contain).
export function coverSize(cw,ch,scale=1,fit='cover'){if(!cw||!ch)return null;let w,h;const r=cw/ch,A=16/9;const contain=fit==='contain'||(fit==='smart'&&Math.max(r/A,A/r)>1.12);if((r>A)!==contain){w=cw;h=cw*9/16}else{h=ch;w=ch*16/9}if(fit==='contain')return {w:Math.floor(w*scale),h:Math.floor(h*scale)};return {w:Math.ceil(w*scale)+2,h:Math.ceil(h*scale)+2}}
// contain (v33.1 cinema): whole-pixel size and position, NO transform on the iframe or its box (transforms soften video).
// min: lay the player out at least `min` CSS px wide (v33.1: devicePixelRatio-aware, e.g. 1920/dpr) and scale it down (never up), so YouTube's size-based adaptive logic
// is willing to pick 1080p even on small screens. Pointer input still maps through the transform.
// cap (Data Saver): lay the player out at most `cap` CSS px wide and scale it up visually. YouTube's adaptive player picks
// its resolution from the iframe's layout size, so this keeps streams around 480p without breaking adaptive streaming.
// v35: in 'over' mode the thin orange frame is a screen-edge hairline (.cine-frame in Landing); the picture is the largest contain box inside it.
// safe (v34.1 fullscreen): {T}. Contain only. The picture is always the LARGEST contain box (thin frame hugs its edges).
// mode 'top' = portrait with a natural letterbox band >= T px above the picture (chrome lives there); 'over' = no band, so the
// chrome overlays the picture top-centre and auto-hides, never the corner logos. The mode and picture rect are published as
// a 'cw-cine' event + CSS vars on the parent for the chrome and chat.
let probe;function safeInsets(){try{if(!probe){probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)';document.body.appendChild(probe)}const c=getComputedStyle(probe);return {t:parseFloat(c.paddingTop)||0,l:parseFloat(c.paddingLeft)||0,r:parseFloat(c.paddingRight)||0}}catch(e){return {t:0,l:0,r:0}}}
export default function Cover({fit='cover',scale=1,anchorY=.5,className='',style,cap=0,min=0,inset=0,safe=null,children}){const r=useRef();const [s,setS]=useState(null);
 const sT=safe?.T||0,sG=safe?.G||0;
 useLayoutEffect(()=>{const p=r.current?.parentElement;if(!p)return;const f=()=>{const b=p.getBoundingClientRect();const pw=p.clientWidth||b.width,ph=p.clientHeight||b.height;if(!(pw>8&&ph>8))return; // v34: a momentarily hidden/zero-size parent keeps the last box (no collapse → no layout shift)
   let n=coverSize(pw-2*inset,ph-2*inset,scale,fit);let mode='';if(n){n.top=Math.round((ph-n.h)*anchorY);n.left=Math.round((pw-n.w)/2);
   if(sT&&fit==='contain'){const sa=safeInsets();mode=ph>pw&&n.top>=sT+sa.t?'top':'over'; // v34.1: always the LARGEST contain box (no shrink, no reserved gutters); 'top' = a real letterbox band exists above the picture, else chrome overlays the picture top-centre (corners stay clear)
    n.mode=mode;p.dataset.cine=mode;const H=document.documentElement;H.dataset.cine=mode;for(const e of [p,H]){e.style.setProperty('--cine-top',n.top+'px');e.style.setProperty('--cine-left',n.left+'px');e.style.setProperty('--cine-w',n.w+'px');e.style.setProperty('--cine-h',n.h+'px');e.style.setProperty('--cine-gb',Math.max(0,ph-n.top-n.h)+'px')}
    const d={mode,top:n.top,left:n.left,w:n.w,h:n.h,pw,ph};window.__cwCine=d;window.dispatchEvent(new CustomEvent('cw-cine',{detail:d}))}}
  setS(o=>!n?o:o&&o.w===n.w&&o.h===n.h&&o.top===n.top&&o.left===n.left?o:n)};f();
  const o=new ResizeObserver(f);o.observe(p);addEventListener('orientationchange',f);return()=>{o.disconnect();removeEventListener('orientationchange',f);if(sT){delete document.documentElement.dataset.cine;window.__cwCine=null}}},[scale,anchorY,fit,inset,sT,sG]);
 return <div ref={r} className={`lyt ${className}`} data-cover={s?`${s.w}x${s.h}`:''} style={{...(s?{width:s.w+'px',height:s.h+'px',...(fit==='contain'?{left:s.left+'px',top:s.top+'px',transform:'none'}:anchorY!==.5?{top:s.top+'px',transform:'translateX(-50%)'}:{})}:{}),...style}}>{cap&&s&&s.w>cap?<div className="cover-cap" data-cap={cap} style={{width:cap+'px',height:Math.round(cap*s.h/s.w)+'px',transform:`scale(${s.w/cap})`,transformOrigin:'0 0'}}>{children}</div>:!cap&&min&&s&&s.w<min?<div className="cover-hd" data-min={min} style={{width:min+'px',height:Math.round(min*s.h/s.w)+'px',transform:`scale(${s.w/min})`,transformOrigin:'0 0'}}>{children}</div>:children}</div>}
