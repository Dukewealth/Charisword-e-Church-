export const CHANNEL_ID='UCoQcQW74uDkO0wIcFspHG_g';
const NAMED={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…'};
// Decode HTML entities (named + numeric). Loop twice for double-encoded titles like &amp;amp;.
export const dec=s=>{let x=String(s??'');for(let i=0;i<2;i++)x=x.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,e)=>e[0]==='#'?(()=>{try{return String.fromCodePoint(e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):+e.slice(1))}catch{return m}})():NAMED[e.toLowerCase()]??m);return x};
// Latest uploads. YouTube's channel RSS feed started returning 404 (Oct 2026), so read the uploads playlist via the
// Data API first (playlistItems = 1 quota unit per call, cached 10 min per instance), fall back to RSS, and on any
// failure serve the last good list rather than an error.
let vc=null,vat=0,vpend=null;const VTTL=600e3;
const okVid=v=>/^[\w-]{11}$/.test(v.id||'')&&!/^(private|deleted) video$/i.test(v.title);
async function viaPlaylist(key){const r=await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=15&playlistId=UU${CHANNEL_ID.slice(2)}&key=${key}`);if(!r.ok)throw new Error('playlistItems '+r.status);
 return ((await r.json()).items||[]).map(i=>{const s=i.snippet||{},id=i.contentDetails?.videoId||s.resourceId?.videoId;return {id,title:dec(s.title||''),desc:dec(s.description||'').slice(0,300),published:i.contentDetails?.videoPublishedAt||s.publishedAt,thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}}).filter(okVid)}
async function viaRss(){const r=await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`);if(!r.ok)throw new Error('feed '+r.status);
 const x=await r.text();return [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m=>{const e=m[1];const g=t=>(e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))||[])[1];
  const id=g('yt:videoId');return {id,title:dec(g('title')||''),desc:dec(g('media:description')||'').slice(0,300),published:g('published'),thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}}).filter(okVid)}
async function load(){const key=process.env.YOUTUBE_API_KEY;let err;
 if(key){try{const v=await viaPlaylist(key);if(v.length)return v}catch(e){err=e;console.warn("feed: playlist failed:",e.message)}}
 try{const v=await viaRss();if(v.length)return v}catch(e){err=e}
 throw err||new Error('no videos')}
export async function fetchVideos(){if(vc&&Date.now()-vat<VTTL)return vc;
 if(!vpend)vpend=load().then(v=>{vc=v;vat=Date.now();return v}).finally(()=>{vpend=null});
 try{return await vpend}catch(e){if(vc)return vc;throw e}}

// Legacy URL: /api/feed used to crash (no handler). Send it to /api/videos.
export default function handler(req,res){res.statusCode=308;res.setHeader('Location','/api/videos');res.end()}
