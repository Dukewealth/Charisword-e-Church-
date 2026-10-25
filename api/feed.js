export const CHANNEL_ID='UCoQcQW74uDkO0wIcFspHG_g';
const NAMED={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…'};
// Decode HTML entities (named + numeric). Loop twice for double-encoded titles like &amp;amp;.
export const dec=s=>{let x=String(s??'');for(let i=0;i<2;i++)x=x.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,e)=>e[0]==='#'?(()=>{try{return String.fromCodePoint(e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):+e.slice(1))}catch{return m}})():NAMED[e.toLowerCase()]??m);return x};
export async function fetchVideos(){const r=await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`);if(!r.ok)throw new Error('feed '+r.status);
 const x=await r.text();return [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m=>{const e=m[1];const g=t=>(e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))||[])[1];
  const id=g('yt:videoId');return {id,title:dec(g('title')||''),desc:dec(g('media:description')||'').slice(0,300),published:g('published'),thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}})}
