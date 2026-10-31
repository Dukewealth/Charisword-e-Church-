// v33.1: read-only YouTube live chat for the current live stream, merged into the in-app live chat.
// Primary (0 quota): one shared server fetch of youtube.com/live_chat (ytInitialData) every ~12s, cached in KV + memory.
// Fallback (quota): YouTube Data API liveChatMessages.list (~5 units/call) — only if scraping fails, at most every 20s,
// hard daily budget (YT_CHAT_BUDGET units, default 2000), and never while livecore has flagged quota exhaustion.
import {one,run} from './chatstore.js';
const TTL=12e3,API_EVERY=20e3,BUDGET=+(process.env.YT_CHAT_BUDGET||2000);
const mem=new Map();const pending=new Map();
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
// eslint-disable-next-line no-control-regex -- strip control/bidi chars from YouTube text
const clean=s=>String(s||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
const safeAv=u=>{u=String(u||'');return /^https:\/\/yt\d\.(ggpht|googleusercontent)\.com\/[\w\-./=~%]+$/.test(u)?u.replace(/=s\d+-/,'=s64-'):null};
const runsText=r=>(r?.runs||[]).map(x=>x.text!=null?x.text:x.emoji?(x.emoji.isCustomEmoji?(x.emoji.shortcuts?.[0]||''):(x.emoji.emojiId||x.emoji.shortcuts?.[0]||'')):'').join('')||r?.simpleText||'';
function walk(o,out){if(Array.isArray(o)){for(const x of o)walk(x,out);return}if(!o||typeof o!=='object')return;
 for(const k in o){const v=o[k];if(k==='liveChatTextMessageRenderer'||k==='liveChatPaidMessageRenderer')out.push(v);else if(typeof v==='object')walk(v,out)}}
export function parseChatHtml(h){const m=h.match(/(?:window\["ytInitialData"\]|var ytInitialData)\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);if(!m)return null;let d;try{d=JSON.parse(m[1])}catch{return null}
 const rs=[];walk(d,rs);return rs.map(v=>({id:'yt_'+String(v.id||'').replace(/[^\w-]/g,'').slice(-40),name:clean(v.authorName?.simpleText).slice(0,60)||'YouTube viewer',av:safeAv(v.authorPhoto?.thumbnails?.slice(-1)[0]?.url),
  text:clean(runsText(v.message)).slice(0,300),paid:v.purchaseAmountText?clean(v.purchaseAmountText.simpleText).slice(0,20):undefined,ts:Math.round(+v.timestampUsec/1000)||Date.now()})).filter(x=>x.id.length>4&&x.text)}
async function scrape(id){const r=await fetch(`https://www.youtube.com/live_chat?v=${id}&is_popout=1`,{headers:{'User-Agent':UA,'Accept-Language':'en-US,en;q=0.9'},signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw new Error('live_chat '+r.status);const h=await r.text();const ms=parseChatHtml(h);if(!ms)throw new Error('no ytInitialData');return ms}
async function viaApi(id){const key=process.env.YOUTUBE_API_KEY;if(!key)return null;if(await one('GET','live:quota').catch(()=>null))return null;
 const day='ytq:'+new Date().toISOString().slice(0,10);const used=+(await one('GET',day).catch(()=>0)||0);if(used+6>BUDGET)return null;
 let cid=await one('GET','ytcid:'+id).catch(()=>null);
 if(!cid){const r=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${id}&key=${key}`,{signal:AbortSignal.timeout(6000)});await run([['INCRBY',day,1],['EXPIRE',day,172800]]);
  if(r.status===403||r.status===429){await one('SET','live:quota','1','EX',1800);return null}const j=await r.json();cid=j.items?.[0]?.liveStreamingDetails?.activeLiveChatId;if(!cid)return null;await one('SET','ytcid:'+id,cid,'EX',21600)}
 const r=await fetch(`https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${encodeURIComponent(cid)}&part=snippet,authorDetails&maxResults=200&key=${key}`,{signal:AbortSignal.timeout(6000)});await run([['INCRBY',day,5],['EXPIRE',day,172800]]);
 if(r.status===403||r.status===429){await one('SET','live:quota','1','EX',1800);return null}if(!r.ok)return null;const j=await r.json();
 return (j.items||[]).slice(-60).map(x=>({id:'yt_'+String(x.id).replace(/[^\w-]/g,'').slice(-40),name:clean(x.authorDetails?.displayName).slice(0,60)||'YouTube viewer',av:safeAv(x.authorDetails?.profileImageUrl),text:clean(x.snippet?.displayMessage).slice(0,300),ts:Date.parse(x.snippet?.publishedAt)||Date.now()})).filter(x=>x.text)}
async function compute(id){let items=null,src='page';try{items=await scrape(id)}catch(e){src='api'}
 if(!items){const last=+(await one('GET','ytapi:at:'+id).catch(()=>0)||0);if(Date.now()-last>=API_EVERY){await one('SET','ytapi:at:'+id,String(Date.now()),'EX',120).catch(()=>{});items=await viaApi(id).catch(()=>null)}}
 return items?{items:items.slice(-50),src,at:Date.now()}:null}
export async function ytChat(id){if(!/^[\w-]{11}$/.test(id))return {items:[]};const m=mem.get(id);if(m&&Date.now()-m.at<TTL)return m;
 const kv=await one('GET','ytc:'+id).then(x=>x&&JSON.parse(x)).catch(()=>null);if(kv&&Date.now()-kv.at<TTL){mem.set(id,kv);return kv}
 if(pending.has(id))return pending.get(id);
 const p=(async()=>{// one shared fetcher across instances: short KV lock; losers serve the previous copy
  const got=await one('SET','ytc:lock:'+id,'1','NX','EX',8).catch(()=>'OK');if(!got&&kv)return kv;
  const r=await compute(id);const out=r||kv||{items:[],at:Date.now(),src:'none'};if(r){await one('SET','ytc:'+id,JSON.stringify(r),'EX',600).catch(()=>{});mem.set(id,r)}return out})().finally(()=>pending.delete(id));
 pending.set(id,p);return p}
export const __ytReset=()=>{mem.clear();pending.clear()};
