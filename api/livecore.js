import {CHANNEL_ID,fetchVideos,dec} from './feed.js';
let cache={t:0,v:null};let apiDown=0;
const unesc=s=>{try{return dec(JSON.parse('"'+s+'"'))}catch{return dec(s)}};
const base=()=>({live:false,videoId:null,title:null,upcoming:null,embedFallback:`https://www.youtube.com/embed/live_stream?channel=${CHANNEL_ID}`});
async function viaApi(key){
 const ids=(await fetchVideos()).map(v=>v.id).slice(0,15);
 const r=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${ids.join(',')}&key=${key}`);if(!r.ok)throw new Error('videos.list '+r.status);
 const items=(await r.json()).items||[];
 const live=items.find(i=>i.snippet.liveBroadcastContent==='live'&&i.liveStreamingDetails?.actualStartTime&&!i.liveStreamingDetails?.actualEndTime);
 const up=items.filter(i=>i.snippet.liveBroadcastContent==='upcoming').sort((a,b)=>new Date(a.liveStreamingDetails?.scheduledStartTime)-new Date(b.liveStreamingDetails?.scheduledStartTime))[0];
 const o={...base(),source:'videos.list'};
 if(up)o.upcoming={videoId:up.id,title:dec(up.snippet.title),scheduledStartTime:up.liveStreamingDetails?.scheduledStartTime};
 if(live)return {...o,live:true,videoId:live.id,title:dec(live.snippet.title),actualStartTime:live.liveStreamingDetails?.actualStartTime,concurrentViewers:live.liveStreamingDetails?.concurrentViewers};
 return o}
let lastSearch=0;
async function viaSearch(key){ // 100 units: at most every 15 min
 if(Date.now()-lastSearch<900000)return null;lastSearch=Date.now();
 const r=await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${CHANNEL_ID}&eventType=live&type=video&maxResults=1&key=${key}`);if(!r.ok)return null;
 const it=((await r.json()).items||[])[0];if(!it)return null;
 // search.list's live index lags (finished streams linger) — confirm on the watch page.
 const w=await watchLive(it.id.videoId);return w.live?{...base(),source:'search.list',live:true,videoId:it.id.videoId,title:w.title||dec(it.snippet.title)}:null}
const UA={headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36','Accept-Language':'en-US,en','Cookie':'SOCS=CAI; CONSENT=YES+1'}};
// Live only if the player's liveBroadcastDetails says isLiveNow:true and there is no endTimestamp (finished streams/VODs keep isLive markers otherwise).
export function liveFrom(h){const lb=(h.match(/"liveBroadcastDetails":\{[^}]*\}/)||[])[0]||'';const vd=h.match(/"videoDetails":\{"videoId":"([\w-]{11})","title":"((?:[^"\\]|\\.)*)"/);
 const live=!!vd&&/"isLiveNow":true/.test(lb)&&!/"endTimestamp"/.test(lb)&&!/"isLiveNow":false/.test(h);return {live,id:vd?.[1]||null,title:vd?unesc(vd[2]):null}}
async function watchLive(id){try{return liveFrom(await (await fetch(`https://www.youtube.com/watch?v=${id}`,UA)).text())}catch(e){return {live:false}}}
async function viaScrape(){
 const h=await (await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/live`,UA)).text();const canon=(h.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)||[])[1];
 let r=canon?liveFrom(h):{live:false};
 if(r.live&&r.id!==canon)r={live:false};
 if(r.live&&!(await watchLive(canon)).live)r={live:false};
 return {...base(),source:'scrape',live:!!r.live,videoId:r.live?canon:null,title:r.live?r.title:null}}
export async function fetchLive(){if(cache.v&&Date.now()-cache.t<60000)return cache.v;
 const key=process.env.YOUTUBE_API_KEY;let v=null;
 if(key&&Date.now()-apiDown>1800e3){try{v=await viaApi(key)}catch(e){v=null;apiDown=Date.now()}
  if(!v||(!v.live&&!v.upcoming)){const s=await viaSearch(key).catch(()=>null);if(s)v={...(v||{}),...s}}}
 if(!v)v=await viaScrape();
 v.checkedAt=new Date().toISOString();cache={t:Date.now(),v};return v}
