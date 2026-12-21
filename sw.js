const prefix='photo-field-'+self.registration.scope;
const cacheName=prefix+'5.0.29';
const assets=['./','index.html','history.js?v=526','field.js?v=528','field.css?v=528','rapid-tap-v444.css?v=444','camera-meter-v448.css?v=500','more-tools-v445.css?v=446','auto-iso-v443.js?v=501','exposure-priority-v442.js?v=500','camera-meter-v448.js?v=500','more-tools-v445.js?v=500','manifest.webmanifest?v=513','vendor/suncalc.js','vendor/exifr.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
 await Promise.allSettled(['icon-192.png?v=505','apple-touch-icon.png?v=505','icon-512.webp?v=505','favicon.png?v=505'].map(path=>cache.add(path)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   if(req.mode==='navigate'){
     try{const res=await fetch(req);if(res.ok)return res}catch{}
     return (await cache.match('./'))||Response.error();
   }
   return (await cache.match(req))||fetch(req);
 })());
});
