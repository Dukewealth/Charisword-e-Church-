import {searchChannel} from './channelcore.js';
export default async function handler(req,res){try{const q=new URL(req.url,'http://x').searchParams.get('q')||'';const v=await searchChannel(q);res.setHeader('Cache-Control','s-maxage=86400');res.status(200).json(v)}catch(e){res.status(429).json({error:String(e)})}}
