import {cors} from './_cors.js';
import {fetchChannel} from './channelcore.js';
export default async function handler(req,res){if(!cors(req,res))return;try{const v=await fetchChannel();res.setHeader('Cache-Control','s-maxage=3600, stale-while-revalidate=86400');res.status(200).json(v)}catch(e){res.status(502).json({error:String(e)})}}
