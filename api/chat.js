import {cors} from './_cors.js';
import {handle} from './chatcore.js';import avatar from './_avatar.js';import media from './_media.js';import {serveVoice} from './_voice.js';import {ytCallback} from './_ytpost.js';
export default async function handler(req,res){if(req.query?.a==='avatar')return avatar(req,res);if(req.query?.a==='img')return media(req,res);if(req.query?.a==='voice')return serveVoice(req,res);if(req.query?.a==='ytcb')return ytCallback(req,res); // /api/avatar is rewritten here (Hobby plan 12-function cap)
if(!cors(req,res))return;res.setHeader('Cache-Control','no-store');const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'x').split(',')[0].trim();
 try{let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch(e){body={}}}res.status(200).json(await handle(req.method,req.query||{},body,ip))}
 catch(e){const soft=[400,403,429,503].includes(e.code);res.status(soft?200:(e.code||500)).json({error:e.code?e.message:'server error',status:e.code||500,...(e.extra||{})})}}
