// Movies: ONLY official uploads from the rights-holders' own YouTube channels (verified channel IDs).
// Every video is re-checked server-side: its uploader must be in CHANNELS, public and embeddable. No re-uploads.
const K=()=>process.env.YOUTUBE_API_KEY;const TTL=6*3600e3;let cache=null,at=0,pending=null;
export const CHANNELS={
 'UCGyPHwlkRV_Ai7aLRXpXJow':'Damilola Mike-Bamiloye (Mount Zion Film Productions)',
 'UCS3HaOm0opcyM9i5RGeyO2A':'The Winlos',
 'UCBXOFnNTULFaAnj24PAeblg':'The Chosen',
 'UCCtcQHR6-mQHQh6G06IPlDA':'Jesus Film Project',
 'UCvBUfx9_kRoGexuOLr3iKtg':'War Room Movie (Kendrick Brothers)',
 'UCzdOkxnbEsR4pTj0UJ5sDYw':'Show Me The Father (Kendrick Brothers)',
 'UCAbj_nkN7zz56cHhvZe32kA':'Kingdom Story Company'};
const LOCAL=[{pl:'PLcJSLelhBz4ePJKQ-D1_158bSduxXTxNh',ch:'UCGyPHwlkRV_Ai7aLRXpXJow',tag:'Abattoir · Mount Zion'},{pl:'PL7hfDjeiqsWtxih6hjW9LmIKtJYymjHO4',ch:'UCS3HaOm0opcyM9i5RGeyO2A',tag:'The Winlos'}];
// Free official full features/episodes.
const FOREIGN=['o-o2JHhHXys','TGwlXdNewnM','0E-8-NcL7tc','0DPzq53O4DI','LB3QWkTBvr4','UwiURke07Ck'];
// Paid films: official trailer + where to watch (JustWatch lists the current legal services by region).
const TRAILERS=[['mIl-XY9t_Lw','War Room'],['cDHPjlnxhGY','Overcomer'],['2D9AkZS2AxA','The Forge'],['AJvi-wAsjKI','Show Me the Father'],['EYTHwR83Eh0','I Can Only Imagine 2'],['_zxKvpDx0R4','Jesus Revolution'],['jTZwRWozYoM','Unsung Hero'],['OXTEFyoaGDU','Ordinary Angels'],['K5IlqDCN3g0',"Sarah's Oil"],['f2P0XAz-1SE','The Unbreakable Boy'],['GQtcji6EhEA','American Underdog'],['Msa9uI0ojjY','The Best Christmas Pageant Ever']];
const watch=f=>'https://www.justwatch.com/us/search?q='+encodeURIComponent(f);
const dur=s=>{const m=(s||'').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)||[];return ((+m[1]||0)*86400)+((+m[2]||0)*3600)+((+m[3]||0)*60)+(+m[4]||0)};
const j=async u=>{const r=await fetch(u+'&key='+K());if(!r.ok)throw new Error('YouTube '+r.status);return r.json()};
const dec=s=>String(s||'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
async function details(ids){const o=[];for(let i=0;i<ids.length;i+=50){const x=await j(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status,statistics&id=${ids.slice(i,i+50).join(',')}`);
 for(const v of x.items||[]){const s=v.snippet;if(!CHANNELS[s.channelId]||v.status?.privacyStatus!=='public'||v.status?.embeddable===false||s.liveBroadcastContent!=='none')continue;
  o.push({id:v.id,title:dec(s.title),desc:dec(s.description).slice(0,300),published:s.publishedAt,thumb:s.thumbnails?.maxres?.url||s.thumbnails?.high?.url||`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,dur:dur(v.contentDetails?.duration),views:+(v.statistics?.viewCount||0),channel:CHANNELS[s.channelId],chId:s.channelId})}}
 const m=new Map(o.map(v=>[v.id,v]));return ids.map(i=>m.get(i)).filter(Boolean)}
async function plIds(pl){const ids=[];let tok='';for(let n=0;n<4;n++){const x=await j(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${pl}${tok?'&pageToken='+tok:''}`);(x.items||[]).forEach(i=>ids.push(i.contentDetails.videoId));tok=x.nextPageToken;if(!tok)break}return ids}
async function build(){const local=[];for(const s of LOCAL){const v=(await details(await plIds(s.pl))).filter(x=>x.chId===s.ch&&x.dur>=600);v.forEach(x=>x.tag=s.tag);local.push(...v)}
 local.sort((a,b)=>String(b.published).localeCompare(String(a.published)));
 const foreign=(await details(FOREIGN)).map(v=>({...v,tag:v.channel}));
 const tm=new Map(TRAILERS);const trailers=(await details(TRAILERS.map(t=>t[0]))).map(v=>({...v,trailer:true,film:tm.get(v.id),watch:watch(tm.get(v.id)),tag:'Official trailer'}));
 return {rows:[{key:'local',name:'Local Christian Movies',vids:local},{key:'foreign',name:'Foreign Christian Movies',vids:foreign},{key:'trailers',name:'Trailers · Where to watch',vids:trailers}],channels:Object.entries(CHANNELS).map(([id,name])=>({id,name})),at:Date.now()}}
// Keyless fallback (Data API quota exhausted / no key): public playlist RSS + oEmbed (oEmbed fails for private/non-embeddable videos).
const tx=(s,t)=>{const m=s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`));return m?dec(m[1].replace(/<!\[CDATA\[|\]\]>/g,'')).trim():''};
async function rss(pl,ch,tag){const r=await fetch('https://www.youtube.com/feeds/videos.xml?playlist_id='+pl);if(!r.ok)throw new Error('rss '+r.status);const x=await r.text();
 return x.split('<entry>').slice(1).map(e=>({id:tx(e,'yt:videoId'),c:tx(e,'yt:channelId'),title:tx(e,'title'),desc:tx(e,'media:description').slice(0,300),published:tx(e,'published'),views:+((e.match(/views="(\d+)"/)||[])[1]||0)})).filter(v=>/^[\w-]{11}$/.test(v.id)&&v.c===ch&&!/trailer|teaser|bts|behind the scenes/i.test(v.title)).map(v=>({id:v.id,title:v.title,desc:v.desc,published:v.published,thumb:`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,dur:0,views:v.views,channel:CHANNELS[ch],chId:ch,tag}))}
async function oe(id){try{const r=await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v='+id)}`);if(!r.ok)return null;const o=await r.json();return {id,title:dec(o.title),desc:'',published:'',thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,dur:0,views:0,channel:o.author_name,chId:'oembed'}}catch{return null}}
async function lite(){const local=(await Promise.all(LOCAL.map(s=>rss(s.pl,s.ch,s.tag).catch(()=>[])))).flat().sort((a,b)=>String(b.published).localeCompare(String(a.published)));
 const foreign=(await Promise.all(FOREIGN.map(oe))).filter(Boolean).map(v=>({...v,tag:v.channel}));const tm=new Map(TRAILERS);
 const trailers=(await Promise.all(TRAILERS.map(t=>oe(t[0])))).filter(Boolean).map(v=>({...v,trailer:true,film:tm.get(v.id),watch:watch(tm.get(v.id)),tag:'Official trailer'}));
 if(!local.length&&!foreign.length&&!trailers.length)throw new Error('fallback empty');
 return {rows:[{key:'local',name:'Local Christian Movies',vids:local},{key:'foreign',name:'Foreign Christian Movies',vids:foreign},{key:'trailers',name:'Trailers · Where to watch',vids:trailers}],channels:Object.entries(CHANNELS).map(([id,name])=>({id,name})),at:Date.now(),lite:true}}
async function full(){if(!K())return lite();try{return await build()}catch(e){console.warn('movies: Data API failed, using RSS fallback:',e.message);return lite()}}
export async function movies(){if(cache&&Date.now()-at<TTL)return cache;
 if(!pending)pending=full().then(r=>{cache=r;at=r.lite?Date.now()-TTL+1800e3:Date.now();return r}).finally(()=>{pending=null});
 try{return await pending}catch(e){if(cache)return cache;throw e}}
