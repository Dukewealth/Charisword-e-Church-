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
export async function movies(){if(!K())throw new Error('not configured');if(cache&&Date.now()-at<TTL)return cache;
 if(!pending)pending=build().then(r=>{cache=r;at=Date.now();return r}).finally(()=>{pending=null});
 try{return await pending}catch(e){if(cache)return cache;throw e}}
