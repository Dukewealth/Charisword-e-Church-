import {cors} from './_cors.js';
import {fetchLive} from './livecore.js';
export default async function handler(req,res){if(!cors(req,res))return;try{const v=await fetchLive();res.setHeader('Cache-Control','s-maxage=60, stale-while-revalidate=120');res.status(200).json(v)}catch(e){res.status(200).json({live:false,videoId:null,title:null,error:String(e)})}}
