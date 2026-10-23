export const CHANNEL_ID='UCoQcQW74uDkO0wIcFspHG_g';
const dec=s=>s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
export async function fetchVideos(){const r=await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`);if(!r.ok)throw new Error('feed '+r.status);
 const x=await r.text();return [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m=>{const e=m[1];const g=t=>(e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))||[])[1];
  const id=g('yt:videoId');return {id,title:dec(g('title')||''),published:g('published'),thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}})}
