import {CHANNEL_ID,fetchVideos,dec} from './feed.js';
const K=()=>process.env.YOUTUBE_API_KEY;let cache=null,at=0;let lastSearch=0;
const dur=s=>{const m=(s||'').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)||[];return ((+m[1]||0)*86400)+((+m[2]||0)*3600)+((+m[3]||0)*60)+(+m[4]||0)};
export const CATS=[
 {key:'until',name:'Until Prayers',pl:/^until prayers?$/i,re:/until\s*prayers?/i},
 {key:'super',name:'Sunday SuperGathering Service',pl:/super\s*gathering/i,re:/super\s*gathering|sunday\s*service|sunday/i},
 {key:'midweek',name:'Midweek Service',pl:/^mid[\s-]*week/i,re:/mid\s*-?\s*week/i},
 {key:'prophetic',name:'Prayer & Prophetic Service',pl:/prayer\s*(&|and)\s*prophetic/i,re:/prayer\s*(&|and)\s*prophetic|prophetic\s*service/i}];
async function vids(ids){const o=[];for(let i=0;i<ids.length;i+=50){const x=await j(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,liveStreamingDetails,statistics&id=${ids.slice(i,i+50).join(',')}&key=${K()}`);
  x.items.forEach(v=>{const s=v.snippet;o.push({id:v.id,title:dec(s.title),desc:dec(s.description).slice(0,300),published:s.publishedAt,thumb:s.thumbnails?.high?.url||`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,dur:dur(v.contentDetails?.duration),live:s.liveBroadcastContent,wasLive:!!v.liveStreamingDetails,views:+(v.statistics?.viewCount||0)})})}return o}
async function plItems(id){const ids=[];let tok='';do{const x=await j(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${id}&key=${K()}${tok?'&pageToken='+tok:''}`);x.items.forEach(i=>ids.push(i.contentDetails.videoId));tok=x.nextPageToken}while(tok);return ids}
// Fallback rules for titles that do not name a service (checked in order).
const FALLBACK=[[/\buntil\b/i,'until'],[/mid\s*-?\s*week|5 nights of impartation|8 days of change|singles conference/i,'midweek'],[/travailing|all[\s-]*night|prayer|charis conference|visitation/i,'prophetic'],[/./,'super']];
export function assignCat(title,inPl){const t=String(title||'');const head=t.split('|')[0];
 for(const c of CATS)if(c.re.test(head))return c.key;          // 1) service named in the first title segment
 for(const c of CATS)if(c.key!=='super'&&c.re.test(t))return c.key; // 2) named elsewhere (non-Sunday first: avoids MID-WEEK in Sunday)
 if(CATS[1].re.test(t))return 'super';
 if(inPl)return inPl;                                               // 3) YouTube playlist membership
 return FALLBACK.find(([r])=>r.test(t))[1]}                         // 4) best keyword guess
async function buildCats(all){const by=new Map(all.map(v=>[v.id,v]));let pls=[];
 try{pls=(await j(`https://www.googleapis.com/youtube/v3/playlists?part=snippet&maxResults=50&channelId=${CHANNEL_ID}&key=${K()}`)).items||[]}catch(e){}
 const plOf=new Map();const used={};const extraIds=new Set();
 for(const c of CATS){used[c.key]=[];for(const p of pls.filter(p=>c.pl.test(p.snippet.title.trim()))){used[c.key].push(p.id);try{(await plItems(p.id)).forEach(i=>{if(!plOf.has(i))plOf.set(i,c.key);if(!by.has(i))extraIds.add(i)})}catch(e){}}}
 if(extraIds.size)(await vids([...extraIds])).forEach(v=>{v.extra=true;by.set(v.id,v)});
 const buckets=Object.fromEntries(CATS.map(c=>[c.key,[]]));
 for(const v of by.values())buckets[assignCat(v.title,plOf.get(v.id))].push(v.id);
 return CATS.map(c=>{const ids=buckets[c.key].sort((a,b)=>by.get(b).published.localeCompare(by.get(a).published));return {key:c.key,name:c.name,playlists:used[c.key],count:ids.length,ids,extra:ids.filter(i=>by.get(i).extra).map(i=>by.get(i))}})}
const j=async u=>{const r=await fetch(u);const x=await r.json();if(!r.ok)throw new Error('yt '+r.status+' '+(x.error?.message||''));return x};
const TTL=6*3600e3;let rssAt=0;
// Quota-safe: on Data API failure serve the last good result, else the public RSS feed (latest 15) — never throw.
async function rss(){const v=await fetchVideos();return {count:v.length,source:'rss',videos:v}}
export async function fetchChannel(){if(cache&&Date.now()-at<TTL)return cache;
 if(!K())return rss();
 if(rssAt&&Date.now()-rssAt<1800e3){return cache||rss()}
 try{return await full()}catch(e){console.warn('channel: Data API failed, fallback:',e.message);rssAt=Date.now();if(cache)return cache;return rss()}}
async function full(){
 const pl='UU'+CHANNEL_ID.slice(2);const ids=[];let tok='';
 do{const x=await j(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${pl}&key=${K()}${tok?'&pageToken='+tok:''}`);
  x.items.forEach(i=>ids.push(i.contentDetails.videoId));tok=x.nextPageToken}while(tok&&ids.length<5000);
 const out=[];for(let i=0;i<ids.length;i+=50){const x=await j(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,liveStreamingDetails,statistics&id=${ids.slice(i,i+50).join(',')}&key=${K()}`);
  x.items.forEach(v=>{const s=v.snippet;out.push({id:v.id,title:dec(s.title),desc:dec(s.description).slice(0,300),published:s.publishedAt,thumb:s.thumbnails?.high?.url||`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,dur:dur(v.contentDetails?.duration),live:s.liveBroadcastContent,wasLive:!!v.liveStreamingDetails,views:+(v.statistics?.viewCount||0)})})}
 out.sort((a,b)=>b.published.localeCompare(a.published));
 const cats=await buildCats(out);cache={count:out.length,source:'api',videos:out,categories:cats};at=Date.now();return cache}
const local=async q=>{const t=q.toLowerCase().split(/\s+/).filter(Boolean);const v=(cache?.videos)||(await fetchVideos().catch(()=>[]));return v.filter(x=>t.every(w=>x.title.toLowerCase().includes(w))).slice(0,25)};
export async function searchChannel(q){if(!q)return [];if(!K())return local(q);try{return await apiSearch(q)}catch(e){return local(q)}}
async function apiSearch(q){if(Date.now()-lastSearch<5000)throw new Error('rate limited');lastSearch=Date.now();
 const x=await j(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25&channelId=${CHANNEL_ID}&q=${encodeURIComponent(q.slice(0,80))}&key=${K()}`);
 return x.items.map(i=>({id:i.id.videoId,title:dec(i.snippet.title),desc:dec(i.snippet.description),published:i.snippet.publishedAt,thumb:i.snippet.thumbnails?.high?.url}))}
