// v34: YouTube-style likes/dislikes and app-side comment threads for videos/movies/live.
// Votes: one per member or device (hash vr:<vid> identity -> 1|-1), counts in vc:<vid> {l,d}.
// Dislike counts are never returned publicly (like YouTube); only the caller's own vote.
import {run,one} from './chatstore.js';
export const VID=/^[\w-]{11}$/;const WHO=/^[a-z0-9]{8,40}$/;
const J=s=>{try{return JSON.parse(s)}catch{return null}};
// eslint-disable-next-line no-control-regex
const clean=s=>String(s??'').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\n{3,}/g,'\n\n').trim();
export async function votes(vid,who){if(!VID.test(vid))throw Object.assign(new Error('bad video'),{code:400});
 const [l,c,mine]=await run([['HGET','vc:'+vid,'l'],['HLEN','cm:'+vid+':m'],['HGET','vr:'+vid,WHO.test(who||'')?who:'-']]);
 return {v:vid,l:Math.max(0,+l||0),c:+c||0,mine:+mine||0}}
export async function vote(vid,who,s){if(!VID.test(vid)||!WHO.test(who||''))throw Object.assign(new Error('bad vote'),{code:400});s=+s;if(![1,-1,0].includes(s))throw Object.assign(new Error('bad vote'),{code:400});
 const prev=+(await one('HGET','vr:'+vid,who))||0;if(prev===s)return votes(vid,who);
 const c=[];if(prev===1)c.push(['HINCRBY','vc:'+vid,'l',-1]);if(prev===-1)c.push(['HINCRBY','vc:'+vid,'d',-1]);
 if(s===1)c.push(['HINCRBY','vc:'+vid,'l',1]);if(s===-1)c.push(['HINCRBY','vc:'+vid,'d',1]);
 c.push(s?['HSET','vr:'+vid,who,String(s)]:['HDEL','vr:'+vid,who]);await run(c);return votes(vid,who)}
export async function comments(vid){if(!VID.test(vid))throw Object.assign(new Error('bad video'),{code:400});
 const ids=await one('LRANGE','cm:'+vid+':l',-100,-1)||[];if(!ids.length)return {items:[]};
 const raw=await one('HMGET','cm:'+vid+':m',...ids)||[];
 return {items:raw.map(J).filter(m=>m&&!m.del).map(({id,uid,name,av,text,ts,re})=>({id,uid,name,av,text,ts,re}))}}
export async function comment(u,vid,text,re,{BAD,LINK,OKLINK}){if(!VID.test(vid))throw Object.assign(new Error('bad video'),{code:400});
 const t=clean(text);if(!t)throw Object.assign(new Error('Write something first'),{code:400});if(t.length>500)throw Object.assign(new Error('Comment too long (max 500 characters)'),{code:400});
 if(BAD.test(t))throw Object.assign(new Error('Please keep comments kind'),{code:400});if((t.match(LINK)||[]).some(l=>!OKLINK.test(l)))throw Object.assign(new Error('Outside links are not allowed'),{code:400});
 const m={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),uid:u.uid,name:u.name,av:u.av,text:t,ts:Date.now(),...(re&&/^[a-z0-9]{6,20}$/.test(re)?{re}:{})};
 await run([['HSET','cm:'+vid+':m',m.id,JSON.stringify(m)],['RPUSH','cm:'+vid+':l',m.id],['LTRIM','cm:'+vid+':l',-500,-1]]);return {item:m}}
export async function uncomment(u,vid,id,admin){if(!VID.test(vid)||!/^[a-z0-9]{6,20}$/.test(id||''))throw Object.assign(new Error('bad comment'),{code:400});
 const m=J(await one('HGET','cm:'+vid+':m',id));if(!m)return {ok:true};if(m.uid!==u.uid&&!admin)throw Object.assign(new Error('Not your comment'),{code:403});
 await run([['HDEL','cm:'+vid+':m',id],['LREM','cm:'+vid+':l',0,id]]);return {ok:true}}
