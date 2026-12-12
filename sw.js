const CACHE = 'my-music-playback-v9';
const SHELL = ['./', './index.html', './manifest.json', './cover.jpg'];
self.addEventListener('install', event => event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(SHELL);await self.skipWaiting()})()));
self.addEventListener('activate', event => event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch', event => {
 const r=event.request;if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;
 if(r.mode==='navigate'){event.respondWith((async()=>{try{const x=await fetch(r);(await caches.open(CACHE)).put('./index.html',x.clone());return x}catch(e){return (await caches.match('./index.html'))||(await caches.match('./'))}})());return}
 event.respondWith((async()=>{const c=await caches.match(r);if(c)return c;try{const x=await fetch(r);if(x&&x.ok)(await caches.open(CACHE)).put(r,x.clone());return x}catch(e){return c||Response.error()}})());
});