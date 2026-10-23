import {fetchVideos} from './feed.js';
export default async function handler(req,res){try{const v=await fetchVideos();res.setHeader('Cache-Control','s-maxage=1800, stale-while-revalidate=86400');res.status(200).json(v)}catch(e){res.status(502).json({error:String(e)})}}
