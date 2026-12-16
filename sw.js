// Application shell only. Payloads are individually SHA-256 checked and persisted by the town in IndexedDB.
const scope=self.registration.scope;
const code='zhoujiaping:'+new URL(scope).pathname+':',version=code+'7e9ac5ff6c18406b2f94';
const entry=new URL('index.html',scope).href;
const checksum=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(n=>n.toString(16).padStart(2,'0')).join('');
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const r=await fetch(entry,{cache:'no-store',credentials:'same-origin'});
 if(!r.ok||r.redirected||await checksum(await r.clone().arrayBuffer())!=='7e9ac5ff6c18406b2f940c3f15409967613643f1ff592f27aa5778e76a3d392a')throw Error('Application shell changed');
 const cache=await caches.open(version);await cache.put(entry,r);await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(code)&&k!==version)await caches.delete(k);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||e.request.mode!=='navigate'||(u.origin+u.pathname!==scope&&u.origin+u.pathname!==entry)||u.search)return;
 e.respondWith((async()=>{
  try{
   const ctl=new AbortController(),tid=setTimeout(()=>ctl.abort(),8500);
   try{
    const r=await fetch(e.request,{signal:ctl.signal});if(r.status<500)return r
   }finally{clearTimeout(tid)}
  }catch{}
  return await (await caches.open(version)).match(entry)||Response.error();
 })())
})
