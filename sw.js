// v8.8: No offline caching until iOS PWA update behavior is stabilized.
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('matigry-'))await caches.delete(k);await self.registration.unregister();await self.clients.claim();})()));
self.addEventListener('fetch',e=>{});
