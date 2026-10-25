import {cors} from './_cors.js';
import {searchChannel} from './channelcore.js';
export default async function handler(req,res){if(!cors(req,res))return;try{const q=new URL(req.url,'http://x').searchParams.get('q')||'';if(q.length>100){res.status(400).json({error:'query too long'});return}const v=await searchChannel(q);res.setHeader('Cache-Control','s-maxage=604800');res.status(200).json(v)}catch(e){res.status(429).json({error:String(e)})}}
