// Imported by the Workbox service worker. When a new SW activates, pages running v24+ code answer a ping
// and show the "New update available" toast themselves. Pages that don't answer are old builds (v15–v23)
// with no update UI; they are reloaded onto the new version so nobody stays stuck on a stale cache.
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  const cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(!cs.length)return;
  const ok=new Set();const onMsg=ev=>{if(ev.data&&ev.data.type==='CW_PONG'&&ev.source)ok.add(ev.source.id)};self.addEventListener('message',onMsg);
  for(const c of cs)c.postMessage({type:'CW_PING'});await new Promise(r=>setTimeout(r,2500));self.removeEventListener('message',onMsg);
  // drop any caches not managed by the current Workbox build (old runtime caches from early versions)
  const keep=/^(workbox-precache-v2-|api$)/;for(const k of await caches.keys())if(!keep.test(k))await caches.delete(k);
  for(const c of cs)if(!ok.has(c.id)&&'navigate' in c)try{await c.navigate(c.url)}catch(x){}
})())});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
