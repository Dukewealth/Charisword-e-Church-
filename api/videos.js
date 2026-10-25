import {cors} from './_cors.js';
import {fetchVideos} from './feed.js';import {movies} from './_movies.js';
// /api/movies is rewritten here as ?a=movies (Hobby plan 12-function cap).
export default async function handler(req,res){if(!cors(req,res))return;
 if(req.query?.a==='movies'){try{const m=await movies();res.setHeader('Cache-Control','s-maxage=21600, stale-while-revalidate=86400');res.status(200).json(m)}catch(e){res.status(502).json({error:'Movies are unavailable right now'})}return}
 try{const v=await fetchVideos();res.setHeader('Cache-Control','s-maxage=1800, stale-while-revalidate=86400');res.status(200).json(v)}catch(e){res.status(502).json({error:String(e)})}}
