// Pluggable store: Upstash/Vercel KV REST if env present, else in-memory (dev only).
const URL_=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL;const TOK=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN;
export const configured=()=>!!(URL_&&TOK)||process.env.CHAT_MEMORY==='1';
export const kind=()=>URL_&&TOK?'redis':process.env.CHAT_MEMORY==='1'?'memory':'none';
async function redis(cmds){const r=await fetch(URL_+'/pipeline',{method:'POST',headers:{Authorization:'Bearer '+TOK,'Content-Type':'application/json'},body:JSON.stringify(cmds)});if(!r.ok)throw new Error('store '+r.status);return (await r.json()).map(x=>{if(x.error)throw new Error(x.error);return x.result})}
const M=globalThis.__chatMem||(globalThis.__chatMem={kv:new Map(),exp:new Map()});
const live=k=>{const e=M.exp.get(k);if(e&&e<Date.now()){M.kv.delete(k);M.exp.delete(k)}return M.kv.get(k)};
function mem(cmds){return cmds.map(([c,k,...a])=>{c=c.toUpperCase();let v=live(k);
 switch(c){case 'GET':return v??null;case 'SET':{if(a.includes('NX')&&v!=null)return null;M.kv.set(k,a[0]);const i=a.indexOf('EX');if(i>=0)M.exp.set(k,Date.now()+a[i+1]*1000);else M.exp.delete(k);return 'OK'}
 case 'INCR':{const n=(+v||0)+1;M.kv.set(k,String(n));return n}case 'INCRBY':{const n=(+v||0)+(+a[0]);M.kv.set(k,String(n));return n}case 'EXPIRE':M.exp.set(k,Date.now()+a[0]*1000);return 1;case 'TTL':{const e=M.exp.get(k);return e?Math.ceil((e-Date.now())/1000):-1}
 case 'LREM':{if(!v)return 0;const n=v.length;M.kv.set(k,v.filter(x=>x!==String(a[1])));return n-live(k).length}case 'DEL':[k,...a].forEach(x=>M.kv.delete(x));return 1;case 'HSET':{v=v||{};for(let i=0;i<a.length;i+=2)v[a[i]]=String(a[i+1]);M.kv.set(k,v);return 1}
 case 'HGET':return v?.[a[0]]??null;case 'HGETALL':{const o=[];for(const [f,x] of Object.entries(v||{}))o.push(f,x);return o}case 'HDEL':if(v)for(const f of a)delete v[f];return 1;
 case 'HINCRBY':{v=v||{};v[a[0]]=String((+v[a[0]]||0)+(+a[1]));M.kv.set(k,v);return +v[a[0]]}case 'HEXISTS':return v&&a[0] in v?1:0;case 'HKEYS':return Object.keys(v||{});case 'LSET':{if(v)v[+a[0]]=a[1];return 'OK'}case 'HMGET':return a.map(f=>v?.[f]??null);case 'RPUSH':{v=v||[];v.push(...a);M.kv.set(k,v);return v.length}
 case 'LTRIM':{if(!v)return 'OK';const n=v.length;let s=+a[0],e=+a[1];if(s<0)s=Math.max(0,n+s);if(e<0)e=n+e;M.kv.set(k,v.slice(s,e+1));return 'OK'}
 case 'LPUSH':{v=v||[];v.unshift(...a.reverse());M.kv.set(k,v);return v.length}case 'HLEN':return v?Object.keys(v).length:0;case 'LPOP':{if(!v||!v.length)return null;const n=a.length?+a[0]:0;const out=v.splice(0,n||1);M.kv.set(k,v);return n?out:out[0]}case 'LLEN':return v?v.length:0;case 'LRANGE':{if(!v)return [];const n=v.length;let s=+a[0],e=+a[1];if(s<0)s=Math.max(0,n+s);if(e<0)e=n+e;return v.slice(s,e+1)}
 default:throw new Error('mem cmd '+c)}})}
export const run=cmds=>URL_&&TOK?redis(cmds):Promise.resolve(mem(cmds));
export const one=async(...c)=>(await run([c]))[0];
