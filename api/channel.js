import {cors} from './_cors.js';
import {fetchChannel} from './channelcore.js';
export default async function handler(req,res){if(!cors(req,res))return;try{const v=await fetchChannel();res.setHeader('Cache-Control',v.source==='rss'?'s-maxage=900, stale-while-revalidate=604800':'s-maxage=21600, stale-while-revalidate=604800');res.status(200).json(v)}catch(e){res.setHeader('Cache-Control','s-maxage=60');res.status(200).json({count:0,source:'none',videos:[],error:'unavailable'})}}
