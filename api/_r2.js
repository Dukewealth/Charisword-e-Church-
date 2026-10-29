// Minimal SigV4 query presigner for Cloudflare R2 (S3 API) GET URLs — no SDK needed. Bucket stays private.
import {createHmac,createHash} from 'node:crypto';
const H=(k,s)=>createHmac('sha256',k).update(s).digest();const hex=s=>createHash('sha256').update(s).digest('hex');
const enc=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
export const r2ready=()=>!!(process.env.R2_ACCOUNT_ID&&process.env.R2_ACCESS_KEY_ID&&process.env.R2_SECRET_ACCESS_KEY&&process.env.R2_BUCKET);
const KEY=/^((podcasts|music)\/\d{1,9}\.[a-z0-9]{1,5}|books\/\d{1,9}\.(pdf|epub)|(flyers|music-art|book-covers)\/\d{1,9}\.jpg|voice\/a[A-Za-z0-9_-]{22}\.(webm|ogg|m4a))$/;
export function presign(key,ttl=3600,now=new Date(),method='GET'){if(!r2ready()||!KEY.test(key))return null;
 const acc=process.env.R2_ACCOUNT_ID;if(!/^[a-f0-9]{32}$/i.test(acc))return null;const host=`${acc}.r2.cloudflarestorage.com`;
 const path='/'+enc(process.env.R2_BUCKET)+'/'+key.split('/').map(enc).join('/');
 const amz=now.toISOString().replace(/[-:]|\.\d{3}/g,'');const day=amz.slice(0,8);const scope=`${day}/auto/s3/aws4_request`;
 const q=[['X-Amz-Algorithm','AWS4-HMAC-SHA256'],['X-Amz-Credential',`${process.env.R2_ACCESS_KEY_ID}/${scope}`],['X-Amz-Date',amz],['X-Amz-Expires',String(ttl)],['X-Amz-SignedHeaders','host']]
  .map(([k,v])=>`${enc(k)}=${enc(v)}`).sort().join('&');
 const req=[['PUT','DELETE'].includes(method)?method:'GET',path,q,`host:${host}\n`,'host','UNSIGNED-PAYLOAD'].join('\n');const sts=['AWS4-HMAC-SHA256',amz,scope,hex(req)].join('\n');
 const k=H(H(H(H('AWS4'+process.env.R2_SECRET_ACCESS_KEY,day),'auto'),'s3'),'aws4_request');
 return `https://${host}${path}?${q}&X-Amz-Signature=${createHmac('sha256',k).update(sts).digest('hex')}`}
