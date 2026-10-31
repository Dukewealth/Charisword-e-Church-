import {cors} from './_cors.js';
import {fetchVideos} from './feed.js';import {fetchChannel} from './channelcore.js';import {movies} from './_movies.js';import {list as pods,hook,media,src as podSrc,bookFile} from './_podcasts.js';
// /api/movies is rewritten here as ?a=movies (Hobby plan 12-function cap).
export default async function handler(req,res){if(!cors(req,res))return;
 const a=req.query?.a;
 if(a==='podcasts'){try{res.setHeader('Cache-Control','s-maxage=120, stale-while-revalidate=600');res.status(200).json(await pods())}catch(e){res.status(502).json({error:'Podcasts are unavailable right now'})}return}
 if(a==='ps'){res.setHeader('Cache-Control','no-store');try{const r=await podSrc(String(req.query.id||''));r?res.status(200).json(r):res.status(404).json({error:'not found'})}catch(e){res.status(502).json({error:'unavailable'})}return}
 // book file: short-lived presigned R2 URL (bucket stays private); the in-app reader streams it
 if(a==='bf'){res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');try{const r=await bookFile(String(req.query.id||''));r?res.status(200).json(r):res.status(404).json({error:'not found'})}catch(e){res.status(502).json({error:'unavailable'})}return}
 if(a==='pa'||a==='pi'){try{await media(a==='pa'?'audio':'art',String(req.query.id||''),req,res)}catch(e){if(!res.headersSent)res.status(502).end();else res.end()}return}
 if(a==='tghook'){if(req.method!=='POST')return res.status(405).end();let b=req.body;if(typeof b==='string')try{b=JSON.parse(b)}catch(e){b=null}try{const r=await hook(req,b);res.status(r.code).end()}catch(e){res.status(500).end()}return}
 if(a==='movies'){try{const m=await movies();res.setHeader('Cache-Control',m.lite?'s-maxage=1800, stale-while-revalidate=86400':'s-maxage=43200, stale-while-revalidate=604800');res.status(200).json(m)}catch(e){res.status(502).json({error:'Movies are unavailable right now'})}return}
 try{const v=await fetchVideos();res.setHeader('Cache-Control','s-maxage=1800, stale-while-revalidate=86400');res.status(200).json(v)}catch(e){try{const c=await fetchChannel();res.setHeader('Cache-Control','s-maxage=900, stale-while-revalidate=86400');res.status(200).json(c.videos||[])}catch(e2){res.status(502).json({error:'Videos are unavailable right now'})}}}
