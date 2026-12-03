/* GYM Hybrid 2.0.1 — reliable update, intact offline data. */
'use strict';
const BUILD='2.0.1';
const CACHE='gym-hybrid-v2.0.1-update';
const BASE=new URL('./',self.registration.scope);
const url=path=>new URL(path,BASE).href;
const INDEX=url('index.html');
const SCRIPTS=['data.js','visuals.js','exercise-catalog.js','anatomy-data.js','illustrations.js','library.js','hybrid.js','app.js'];
const CORE=[INDEX,...SCRIPTS.map(p=>url(p+'?v='+BUILD))];
const OPTIONAL=['manifest.webmanifest','icon-192.png','icon-512.png','anatomy/ATTRIBUTION.txt','DATASET-LICENSE.txt','ILLUSTRATIONS-LICENSE.txt'].map(url);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Always bypass stale browser HTTP cache when staging the new version.
 // A partially uploaded deployment never replaces the working offline shell.
 await Promise.all(CORE.map(async u=>{
  const response=await fetch(new Request(u,{cache:'reload'}));
  if(!response.ok)throw Error('Missing core asset '+u);
  if(u===INDEX&&!(await response.clone().text()).includes('name="gym-build" content="'+BUILD+'"'))throw Error('Index not yet updated');
  await cache.put(u,response);
 }));
 await Promise.allSettled(OPTIONAL.map(async u=>{const r=await fetch(new Request(u,{cache:'reload'}));if(r.ok)await cache.put(u,r)}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 // Clear only superseded Hybrid application caches. Never touch workout data,
 // V1.10 storage, imported media or the gym-oei-pack-v1 illustration cache.
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('gym-hybrid-')&&k!==CACHE).map(k=>caches.delete(k)));
 const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 for(const client of clients)client.postMessage({type:'GYM_UPDATE_READY',build:BUILD});
})()));
self.addEventListener('message',event=>{
 if(event.data?.type==='GYM_BUILD')event.source?.postMessage({type:'GYM_BUILD',build:BUILD});
});
async function navigation(request){
 const cache=await caches.open(CACHE);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3500);
 try{
  const fresh=await fetch(request,{cache:'no-store',signal:controller.signal});
  if(fresh.ok)return fresh;
 }catch{}finally{clearTimeout(timeout)}
 // The staged index matches all cached, versioned script URLs.
 return (await cache.match(INDEX))||Response.error();
}
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==BASE.origin||!u.href.startsWith(BASE.href)||req.cache==='no-store')return;
 if(req.mode==='navigate'){event.respondWith(navigation(req));return}
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),saved=await cache.match(req);
  if(saved)return saved;
  // Do not cache unrelated files, especially user-managed images.
  return fetch(req);
 })());
});
