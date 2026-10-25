// Profile photo: crop to a centred square, resize to 256px WebP in the browser, upload to /api/avatar.
import {getProfile,setProfile} from './profile.js';
export const MAX_IN=5*1024*1024,MAX_OUT=150*1024;const TYPES=/^image\/(jpeg|png|webp|gif|avif|heic|heif|bmp)$/;
const isCustom=av=>typeof av==='string'&&av.startsWith('/api/avatar?');export {isCustom};
export function key(){const p=getProfile();if(typeof p.avk==='string'&&/^[A-Za-z0-9_-]{32,64}$/.test(p.avk))return p.avk;
 const k=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');setProfile({avk:k});return k}
async function decode(file){if('createImageBitmap' in window){try{return await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){}}
 const url=URL.createObjectURL(file);try{const img=new Image();img.decoding='async';img.src=url;await img.decode();return img}finally{setTimeout(()=>URL.revokeObjectURL(url),0)}}
const toBlob=(c,q)=>new Promise(r=>c.toBlob(r,'image/webp',q));
export async function processPhoto(file){if(!file||!TYPES.test(file.type||''))throw new Error('Please choose an image (JPG, PNG, WebP or GIF)');if(file.size>MAX_IN)throw new Error('That image is over 5 MB — please pick a smaller one');
 let bmp;try{bmp=await decode(file)}catch(e){throw new Error('This image could not be read — try a JPG or PNG')}
 const w=bmp.width,h=bmp.height,s=Math.min(w,h);if(!s)throw new Error('This image could not be read');
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bmp,(w-s)/2,(h-s)/2,s,s,0,0,256,256);bmp.close?.();
 for(const q of [.85,.75,.6,.45]){const b=await toBlob(c,q);if(!b||b.type!=='image/webp')throw new Error('Your browser cannot create WebP images — please update it');if(b.size<=MAX_OUT)return b}
 throw new Error('Photo is too detailed — try another one')}
const b64=async blob=>{const a=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode(...a.subarray(i,i+0x8000));return btoa(s)};
async function post(body){const r=await fetch('/api/avatar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw new Error(d.error||'Upload failed ('+r.status+')');return d}
export async function uploadPhoto(file){const blob=await processPhoto(file);const p=getProfile();const d=await post({uid:p.uid,k:key(),img:await b64(blob)});setProfile({av:d.av});return d.av}
export async function removePhoto(){const p=getProfile();if(isCustom(p.av))await post({uid:p.uid,k:key(),remove:true});setProfile({av:null});return null}
