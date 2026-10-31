import {CHANNEL_ID,dec} from './feed.js';import {run,one,configured} from './chatstore.js';
let cache={t:0,v:null};let apiDown=0,apiQuota=false;
const unesc=s=>{try{return dec(JSON.parse('"'+s+'"'))}catch{return dec(s)}};
const base=()=>({live:false,videoId:null,title:null,upcoming:null,embedFallback:`https://www.youtube.com/embed/live_stream?channel=${CHANNEL_ID}`});
// Uploads playlist (UC… → UU…) lists live broadcasts too; 1 quota unit.
async function uploads(key){let r;try{r=await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=15&playlistId=UU${CHANNEL_ID.slice(2)}&key=${key}`)}catch{return []}if(r.status===403||r.status===429){const e=new Error('playlistItems '+r.status);e.quota=true;throw e}try{if(!r.ok)return [];return ((await r.json()).items||[]).map(i=>i.contentDetails?.videoId).filter(Boolean)}catch{return []}}
// Quota-free: even the bot-walled /live page still names the current broadcast in currentVideoEndpoint.
export function idsFromLivePage(h){const out=[];const c=h.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);if(c)out.push(c[1]);
 const ce=h.match(/"currentVideoEndpoint":\{[^]*?"videoId":"([\w-]{11})"/)||h.match(/"currentVideoEndpoint":\{[^]*?watch\?v=([\w-]{11})/);if(ce)out.push(ce[1]);
 const vd=h.match(/"videoDetails":\{"videoId":"([\w-]{11})"/);if(vd)out.push(vd[1]);return [...new Set(out)]}
async function livePage(){try{return await (await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/live`,UA)).text()}catch{return ''}}
async function viaApi(key,pg=[]){
 // 2 quota units: uploads playlist (lists live broadcasts too) + one videos.list over those IDs and the /live page's ID.
 const upl=await uploads(key);
 const ids=[...new Set([...pg,...upl])].slice(0,50);if(!ids.length)throw new Error('no candidate ids');
 const r=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${ids.join(',')}&key=${key}`);if(!r.ok){const e=new Error('videos.list '+r.status);e.quota=r.status===403||r.status===429;throw e}
 const items=(await r.json()).items||[];
 const live=items.find(i=>i.snippet.liveBroadcastContent==='live'&&i.liveStreamingDetails?.actualStartTime&&!i.liveStreamingDetails?.actualEndTime);
 const up=items.filter(i=>i.snippet.liveBroadcastContent==='upcoming').sort((a,b)=>new Date(a.liveStreamingDetails?.scheduledStartTime)-new Date(b.liveStreamingDetails?.scheduledStartTime))[0];
 const o={...base(),source:'videos.list'};
 if(up)o.upcoming={videoId:up.id,title:dec(up.snippet.title),scheduledStartTime:up.liveStreamingDetails?.scheduledStartTime};
 if(live)return {...o,live:true,videoId:live.id,title:dec(live.snippet.title),actualStartTime:live.liveStreamingDetails?.actualStartTime,concurrentViewers:live.liveStreamingDetails?.concurrentViewers};
 return o}
const UA={headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36','Accept-Language':'en-US,en','Cookie':'SOCS=CAI; CONSENT=YES+1'}};
// Live only if the player's liveBroadcastDetails says isLiveNow:true and there is no endTimestamp (finished streams/VODs keep isLive markers otherwise).
export function liveFrom(h){const lb=(h.match(/"liveBroadcastDetails":\{[^}]*\}/)||[])[0]||'';const vd=h.match(/"videoDetails":\{"videoId":"([\w-]{11})","title":"((?:[^"\\]|\\.)*)"/);
 const live=!!vd&&/"isLiveNow":true/.test(lb)&&!/"endTimestamp"/.test(lb)&&!/"isLiveNow":false/.test(h);return {live,id:vd?.[1]||null,title:vd?unesc(vd[2]):null}}
// Quota-free: the /live page (even bot-walled) renders the current broadcast: its ID (currentVideoEndpoint), title and
// a videoViewCountRenderer with "isLive":true + "N watching now" while live. Finished streams show "N views" without isLive.
export function pageLive(h){const id=idsFromLivePage(h)[0]||null;const i=h.indexOf('"videoPrimaryInfoRenderer"');const pr=i<0?'':h.slice(i,i+30000);
 const vc=(pr.match(/"videoViewCountRenderer":\{[^]{0,600}?"originalViewCount":"\d*"\}/)||[])[0]||'';
 const t=pr.match(/"videoPrimaryInfoRenderer":\{"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/);
 return {id,known:!!(id&&vc),live:!!(id&&/"isLive":true/.test(vc)),viewers:(vc.match(/"originalViewCount":"(\d+)"/)||[])[1]||null,title:t?unesc(t[1]):null}}
const K={v:'live:v',last:'live:last',quota:'live:quota'};const TTL=150e3,LAST=21600;
const kv=async(...c)=>{if(!configured())return null;try{return await one(...c)}catch{return null}};
const kvj=async k=>{const r=await kv('GET',k);try{return r?JSON.parse(r):null}catch{return null}};
async function compute(){
 const key=process.env.YOUTUBE_API_KEY;const h=await livePage();const p=pageLive(h);const o={...base()};
 if(p.live)return {...o,source:'page',live:true,videoId:p.id,title:p.title,concurrentViewers:p.viewers};
 let api=null,apiErr=null;
 const q=apiQuota&&Date.now()-apiDown<1800e3||!!(await kv('GET',K.quota));
 if(key&&!q){try{api=await viaApi(key,p.id?[p.id]:[]);apiDown=0;apiQuota=false}catch(e){apiErr=e;apiDown=Date.now();apiQuota=!!e.quota;if(e.quota)await kv('SET',K.quota,'1','EX',1800)}}
 if(api?.live)return api;
 // Can't confirm (quota out / API error / page inconclusive): keep the last confirmed live video for up to 6 h,
 // unless the page clearly shows that same video has ended.
 const last=await kvj(K.last);const pageSaysEnded=p.known&&!p.live&&(!last||p.id===last.videoId);
 if(!api&&last&&!pageSaysEnded&&Date.now()-last.t<LAST*1000)return {...o,source:'last-confirmed',stale:true,live:true,videoId:last.videoId,title:last.title,actualStartTime:last.actualStartTime||null,concurrentViewers:null,note:apiErr?.quota||q?'YouTube API quota exhausted; showing the last confirmed live stream':'live status could not be re-verified'};
 if(api)return api;
 return {...o,source:q?'quota':'none'}}
let pending=null;export const __reset=()=>{cache={t:0,v:null}}; // tests
export async function fetchLive(){const mk=process.env.CW_LIVE_MOCK;if(mk&&!process.env.VERCEL)return {live:true,videoId:mk,title:'Mock Live Service',concurrentViewers:'1234',actualStartTime:new Date().toISOString()}; // local tests only, never on Vercel
 if(cache.v&&Date.now()-cache.t<TTL)return cache.v;
 const shared=await kvj(K.v);if(shared&&Date.now()-shared.t<TTL){cache={t:shared.t,v:shared.v};return shared.v}
 if(pending)return pending;
 pending=(async()=>{let v;try{v=await compute()}catch(e){v={...base(),source:'error',error:String(e.message||e)}}
  v.checkedAt=new Date().toISOString();const t=Date.now();cache={t,v};
  const cmds=[['SET',K.v,JSON.stringify({t,v}),'EX',Math.ceil(TTL/1000)]];
  if(v.live&&!v.stale)cmds.push(['SET',K.last,JSON.stringify({videoId:v.videoId,title:v.title,actualStartTime:v.actualStartTime||null,t}),'EX',LAST]);
  if(configured())await run(cmds).catch(()=>{});return v})().finally(()=>{pending=null});
 return pending}
