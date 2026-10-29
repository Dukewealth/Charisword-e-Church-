// Grow: podcasts (@cwaudiohub), music (@cwmusiclibrary) and books (@cwdigilibraryofficial, PDF/EPUB, mirrored to R2 by scripts/podsync only).
// The channel's public web preview (t.me/s/cwaudiohub) is disabled and every post is protected
// ("Please open Telegram to view this post"), so nothing can be scraped. Episodes come from a Telegram bot
// that is an admin of the channel: Telegram pushes each channel post to our webhook, we store metadata in KV,
// and audio/flyer bytes are proxied from api.telegram.org (the bot token never reaches the browser).
// Bot API limit: getFile only serves files up to 20 MB; larger episodes are flagged `big`.
import {run,one,configured} from './chatstore.js';import {presign,r2ready} from './_r2.js';import {timingSafeEqual,createHash} from 'node:crypto';

export const NS={pod:{ch:'cwaudiohub',kind:'audio',pre:'p',url:''},mus:{ch:'cwmusiclibrary',kind:'music',pre:'m',url:'m'},lib:{ch:'cwdigilibraryofficial',kind:'book',pre:'b',url:'b'}};
const nsOf=u=>Object.keys(NS).find(k=>NS[k].ch===String(u||'').toLowerCase());
const REF=/^([mb]?)(\d{1,9})$/;const ref=x=>{const m=String(x||'').match(REF);return m?{ns:m[1]==='m'?'mus':m[1]==='b'?'lib':'pod',id:m[2]}:null};const TG='https://api.telegram.org';const TOK=()=>process.env.TELEGRAM_BOT_TOKEN||'';
const J=x=>{try{return JSON.parse(x)}catch(e){return null}};const ID=/^\d{1,9}$/;const PATH=/^[A-Za-z0-9_\-/.]{1,200}$/;
const clean=s=>String(s||'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200f\u202a-\u202e]/g,'').trim(); // eslint-disable-line no-control-regex
const MAXC=2*1024*1024; // bytes per proxied range response
// --- public channel info (title/subscribers/photo) from t.me — only fixed URL, cached
const infos={};const NAME={cwaudiohub:'Charisword Audio Hub',cwmusiclibrary:'Charisword Music Hub',cwdigilibraryofficial:'Charisword Digital Library'};
async function channelInfo(CH=NS.pod.ch){let {info,infoAt}=infos[CH]||{};if(info&&Date.now()-infoAt<6*3600e3)return info;try{const r=await fetch('https://t.me/'+CH,{headers:{'user-agent':'Mozilla/5.0'},redirect:'manual'});const h=await r.text();
 const m=k=>(h.match(new RegExp(`<meta property="${k}" content="([^"]*)"`))||[])[1]||'';const subs=(h.match(/tgme_page_extra">([^<]*)/)||[])[1]||'';
 const photo=m('og:image');info={title:m('og:title')||NAME[CH],desc:m('og:description'),subs:subs.replace(/\s+/g,' ').trim(),photo:/^https:\/\/cdn\d?\.telesco\.pe\/file\/[\w-]+\.jpg$/.test(photo)?photo:null,url:'https://t.me/'+CH};infos[CH]={info,infoAt:Date.now()}}catch(e){info=info||{title:NAME[CH],url:'https://t.me/'+CH}}return info}
// --- series/title helpers
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
function seriesOf(t){const s=t.split(/\s[|–—-]\s|\s*\|\|\s*|:\s/)[0].replace(/\b(part|pt|day|session|episode|ep)\.?\s*\d+.*$/i,'').replace(/\s*\d+\s*$/,'').trim();return s.length>=3&&s.length<=60&&s!==t?s:''}
function pub(e,ns='pod'){const n=NS[ns],u=n.url+e.id;return {id:n.pre+e.id,kind:n.kind,album:e.album||'',mid:e.id,title:e.title,performer:e.performer||'',dur:e.dur||0,date:e.date,caption:e.caption||'',series:e.series||'',month:e.month,
 art:e.fk||e.flyer||e.thumb?`/api/podcasts/art/${u}`:null,audio:e.big&&!e.r2?null:`/api/podcasts/audio/${u}`,big:!!e.big,tg:`https://t.me/${n.ch}/${e.id}`}}
// books: only titles whose file is mirrored to R2 are listed (the reader streams from R2; Telegram is never shown to users)
const FMT=/^(pdf|epub)$/;
function pubBook(e){return {id:'b'+e.id,kind:'book',mid:e.id,title:e.title||('Book '+e.id),author:e.author||'',category:e.category||'',format:FMT.test(e.format)?e.format:'pdf',pages:+e.pages||0,size:+e.size||0,date:e.date,month:e.month||'',caption:e.caption||'',
 cover:e.fk||e.flyer||e.thumb?`/api/podcasts/art/b${e.id}`:null}}
async function books(){const all=await one('HGETALL','lib:eps')||[];return all.filter((x,i)=>i%2).map(J).filter(e=>e&&e.r2&&ID.test(String(e.id))).sort((a,b)=>b.date-a.date).map(pubBook)}
export async function bookFile(x){const m=String(x||'').match(/^b?(\d{1,9})$/);if(!m||!configured())return null;const e=J(await one('HGET','lib:eps',m[1]));if(!e?.r2||!r2ready())return null;
 const url=presign(e.r2,2*3600);return url?{url,format:FMT.test(e.format)?e.format:'pdf',size:+e.size||0,exp:Date.now()+2*3600e3}:null}
async function eps(ns){const all=await one('HGETALL',ns+':eps')||[];return all.filter((x,i)=>i%2).map(J).filter(Boolean).sort((a,b)=>b.date-a.date).map(e=>pub(e,ns))}
export async function list(){const [ch,mch,lch]=await Promise.all([channelInfo(NS.pod.ch),channelInfo(NS.mus.ch),channelInfo(NS.lib.ch)]);if(!configured())return {configured:false,channel:ch,music_channel:mch,library_channel:lch,episodes:[],music:[],books:[]};
 const [a,m,b]=await Promise.all([eps('pod'),eps('mus'),books()]);return {configured:a.length+m.length+b.length>0||r2ready()||!!TOK(),channel:ch,music_channel:mch,library_channel:lch,episodes:a,music:m,books:b}}
// --- webhook: Telegram → us. Verified by secret header; only posts from @cwaudiohub are accepted.
const eq=(a,b)=>{const x=createHash('sha256').update(String(a)).digest(),y=createHash('sha256').update(String(b)).digest();return timingSafeEqual(x,y)};
export async function hook(req,body){const sec=process.env.TELEGRAM_WEBHOOK_SECRET;if(!TOK()||!sec||sec.length<16)return {code:503};
 if(!eq(req.headers['x-telegram-bot-api-secret-token']||'',sec))return {code:401};
 const m=body?.channel_post||body?.edited_channel_post;const ns=nsOf(m?.chat?.username);if(!m||!ns||ns==='lib'||!ID.test(String(m.message_id)))return {code:200}; // books are mirrored by podsync, not the webhook
 await ingest(m,ns);return {code:200}}
export async function ingest(m,ns='pod'){const id=String(m.message_id);const date=(+m.date||0)*1000;const cap=clean(m.caption||m.text||'').slice(0,1000);
 if(m.photo?.length){const p=m.photo[m.photo.length-1];await one('SET',ns+':flyer',JSON.stringify({f:p.file_id,date,cap,id}),'EX',6*3600);
  // flyer posted after the audio: attach to the latest episode that has none (within 2h)
  const last=J(await one('GET',ns+':lastep'));if(last&&!last.flyer&&date-last.date<2*3600e3){const e=J(await one('HGET',ns+':eps',last.id));if(e&&!e.flyer){e.flyer=p.file_id;await one('HSET',ns+':eps',e.id,JSON.stringify(e))}}return}
 const a=m.audio||m.voice||(m.document&&/^audio\//.test(m.document.mime_type||'')?m.document:null);if(!a)return;
 const fl=J(await one('GET',ns+':flyer'));const flyer=fl&&date-fl.date<2*3600e3&&date>=fl.date-60e3?fl.f:null;
 const first=cap.split('\n').map(s=>s.trim()).find(Boolean)||'';const title=clean(a.title||first||(a.file_name||'').replace(/\.[a-z0-9]+$/i,'').replace(/[_]+/g,' ')||('Audio message '+id)).slice(0,140);
 const d=new Date(date);const e={id,title,performer:clean(a.performer||'').slice(0,80),dur:+a.duration||0,size:+a.file_size||0,mime:String(a.mime_type||'audio/mpeg').slice(0,40),f:a.file_id,
  thumb:a.thumbnail?.file_id||a.thumb?.file_id||null,flyer:flyer||(J(await one('HGET',ns+':eps',id))?.flyer)||null,caption:cap,date,series:seriesOf(title),month:`${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`,big:(+a.file_size||0)>20*1024*1024,kind:NS[ns].kind,album:''};
 const old=J(await one('HGET',ns+':eps',id));if(old?.r2){e.r2=old.r2;e.fk=old.fk||null;e.src='r2';e.big=false}
 await run([...(flyer?[['DEL',ns+':flyer']]:[]),['HSET',ns+':eps',id,JSON.stringify(e)],['SET',ns+':lastep',JSON.stringify({id,date,flyer:e.flyer})]]);return e}
// --- media proxy (SSRF-safe: host is fixed to api.telegram.org; file paths come from Telegram and are validated)
async function filePath(fid){const k='pod:fp:'+createHash('sha1').update(fid).digest('hex');const c=await one('GET',k);if(c)return c;
 const r=await fetch(`${TG}/bot${TOK()}/getFile?file_id=${encodeURIComponent(fid)}`);const j=await r.json().catch(()=>({}));const p=j?.result?.file_path;
 if(!j.ok||typeof p!=='string'||!PATH.test(p)||p.includes('..'))return null;await one('SET',k,p,'EX',3000);return p}
export async function src(x){const r=ref(x);if(!r||r.ns==='lib')return null;const e=J(await one('HGET',r.ns+':eps',r.id));if(!e)return null;
 if(e.r2&&r2ready()){const u=presign(e.r2,4*3600);if(u)return {url:u,exp:Date.now()+4*3600e3}}return {url:`/api/podcasts/audio/${NS[r.ns].url}${e.id}`}}
export async function media(kind,x,req,res){const r0=ref(x);if(!r0||(r0.ns==='lib'&&kind!=='art'))return res.status(404).end();const e=J(await one('HGET',r0.ns+':eps',r0.id));if(!e)return res.status(404).end();
 // R2 mirror (preferred): short-lived presigned redirect; R2 serves Range requests directly, no size limit.
 const rk=kind==='art'?e.fk:e.r2;if(rk&&r2ready()){const u=presign(rk,kind==='art'?86400:4*3600);if(u){res.setHeader('Cache-Control',kind==='art'?'private, max-age=3600':'no-store');res.setHeader('Referrer-Policy','no-referrer');res.statusCode=302;res.setHeader('Location',u);return res.end()}}
 if(!TOK())return res.status(404).end();
 const fid=kind==='art'?(e.flyer||e.thumb):e.f;if(!fid||(kind==='audio'&&e.big))return res.status(404).end();const p=await filePath(fid);if(!p)return res.status(404).end();
 const h={};const rg=String(req.headers.range||'');let m=rg.match(/^bytes=(\d{0,12})-(\d{0,12})$/);
 if(kind==='audio'){const s=m&&m[1]?+m[1]:0;let en=m&&m[2]?+m[2]:s+MAXC-1;if(en-s>=MAXC)en=s+MAXC-1;if(e.size&&en>=e.size)en=e.size-1;h.range=`bytes=${s}-${en}`}
 const up=await fetch(`${TG}/file/bot${TOK()}/${p}`,{headers:h,redirect:'error'});if(!up.ok&&up.status!==206)return res.status(up.status===416?416:502).end();
 res.setHeader('Content-Type',kind==='art'?(/\.png$/i.test(p)?'image/png':'image/jpeg'):(/^audio\/[\w.+-]+$/.test(e.mime)?e.mime:'audio/mpeg'));res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control',kind==='art'?'public, s-maxage=604800, max-age=86400':'private, max-age=3600');res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Disposition','inline');
 for(const k of ['content-length','content-range'])if(up.headers.get(k))res.setHeader(k,up.headers.get(k));
 res.statusCode=up.status;const rd=up.body.getReader();for(;;){const {done,value}=await rd.read();if(done)break;res.write(Buffer.from(value))}res.end()}
