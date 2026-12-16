// Keep only our own project shell. Verified 3D resources are managed by
// the loader in a separate, content-addressed IndexedDB store.
const base=self.registration.scope,ns='zhoujiaping:'+new URL(base).pathname+':',key=ns+'c1956d1345d45955',home=new URL('index.html',base).href;
const integrity={"index.html":"c1956d1345d45955287c003898f6f7a06dea46f1227b0284c4a49beeac7d730c","poster.webp":"3e7a886cb804bb66677f403f61829243f9d1193a17b6fe671c050415641f333e","app.webmanifest":"ca2e62b2137807370f924a011b9f84007c71af2ce7f237400014b8cd3ef1deaf","icon192.png":"67236213b0e27a26c061a3a5e454deb280c3dc15c210dcf2ac7c579bd1a4488e","icon512.png":"c06de481d73c5b08ba21114c979d65ace4df39bf576f1df570f04ff2f471dde7"};
async function check(res,expected){
 if(!res||!res.ok||res.redirected)return false;
 let b=await res.clone().arrayBuffer();
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),i=>i.toString(16).padStart(2,'0')).join('')===expected
}
async function remember(cache,path,required){
 let req=new URL(path,base).href;
 let res=await fetch(req,{cache:required?'no-cache':'force-cache',credentials:'omit'});
 if(!await check(res,integrity[path])){
  if(!required)return;
  res=await fetch(req+'?v=c1956d1345d45955',{cache:'no-store',credentials:'omit'});
  if(!await check(res,integrity[path]))throw Error('Release unavailable')
 }
 await cache.put(req,res)
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 let cache=await caches.open(key);
 await remember(cache,'index.html',true);await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(let q of await caches.keys())if(q.startsWith(ns)&&q!==key)await caches.delete(q);
 await self.clients.claim();
 let cache=await caches.open(key);
 await Promise.allSettled(['poster.webp','app.webmanifest','icon192.png','icon512.png'].map(n=>remember(cache,n,false)))
})()));
self.addEventListener('fetch',e=>{
 let u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(base))return;
 let path=(u.origin+u.pathname).slice(base.length);
 if(e.request.mode==='navigate'&&(!path||path==='index.html')){
  e.respondWith((async()=>{
   let cache=await caches.open(key),stored=await cache.match(home);
   const rev=u.searchParams.get('v');
   if(stored&&(!rev||rev==='260'||rev==='2.6.0'))return stored;
   try{
    let r=await fetch(e.request);if(r.ok)return r
   }catch{}
   return stored||Response.error()
  })());return
 }
 if(!Object.prototype.hasOwnProperty.call(integrity,path)||path==='index.html')return;
 e.respondWith((async()=>{
  let cache=await caches.open(key),req=new URL(path,base).href;
  let r=await cache.match(req);
  if(!r){r=await fetch(e.request);if(await check(r,integrity[path]))await cache.put(req,r.clone())}
  return r
 })())
})

