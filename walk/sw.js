// Never cache unrelated resources. Content-addressed assets live in IndexedDB.
const base=self.registration.scope,ns='zhoujiaping:'+new URL(base).pathname+':',
  key=ns+'b92e46af64e70640',url=part=>new URL(part,base).href;
const integrity={"index.html":"26917aa1d358e85fd04da52a10fd6bb523e954ff373df77f15a0b7b647db0ab0","icon192.png":"67236213b0e27a26c061a3a5e454deb280c3dc15c210dcf2ac7c579bd1a4488e","icon512.png":"c06de481d73c5b08ba21114c979d65ace4df39bf576f1df570f04ff2f471dde7","poster.webp":"3e7a886cb804bb66677f403f61829243f9d1193a17b6fe671c050415641f333e","app.webmanifest":"49c1a66f65188d6dd2d50397715b6277e2da08659ef123eed3f7dac3fb27a12b","download.html":"84b66e13183505b26c2996cdd2f3e30ebd35661b30fe70484b5c26fd53c4f240","device.html":"1283467e8188d6d4bccf342a933189d63ce986015bcb3520dc571322c8c12572","places.html":"37b99609c096a2124d731e4c010b01ba048df8cb64bf1c84500a608c2d616462"};
async function check(res,expected){
 if(!res||!res.ok||res.redirected)return false;
 let b=await res.clone().arrayBuffer();
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),i=>i.toString(16).padStart(2,'0')).join('')===expected
}
async function remember(cache,path,required=false){
 const address=url(path);
 let local=await cache.match(address);
 if(local&&await check(local,integrity[path]))return local;
 for(let i=0;i<(required?2:1);i++){
  try{
   const requestURL=address+(i?'?v=b92e46af64e70640':'');
   let r=await fetch(requestURL,{cache:i?'reload':'force-cache',credentials:'omit',referrerPolicy:'no-referrer'});
   if(!await check(r,integrity[path]))continue;
   await cache.put(address,r.clone());return r
  }catch{}
 }
 if(required)throw Error('已发布的页面尚未同步')
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 let cache=await caches.open(key);
 await remember(cache,'index.html',true);await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(let q of await caches.keys())if(q.startsWith(ns)&&q!==key)await caches.delete(q);
 await self.clients.claim();
 let cache=await caches.open(key);
 await Promise.allSettled(['poster.webp','app.webmanifest','icon192.png','icon512.png'].map(n=>remember(cache,n)))
})()));
self.addEventListener('message',e=>{
 let src=e.source?.url||'';
 if(!src.startsWith(base))return;
 let path=new URL(src).pathname.slice(new URL(base).pathname.length);
 if(!path)path='index.html';
 if(!['index.html','download.html','device.html','places.html'].includes(path)||e.data?.type!=='remember280')return;
 e.waitUntil((async()=>{
  try{
   let c=await caches.open(key),stored=await c.match(url(path));
   if(!stored&&path!=='index.html'){
    // Reuse the browser's cached response including the version query if present.
    let addr=new URL(src);addr.hash='';
    let r=await fetch(addr.href,{cache:'force-cache',credentials:'omit'});
    if(await check(r,integrity[path])){await c.put(url(path),r.clone());stored=r}
   }
   e.ports[0]?.postMessage(!!stored)
  }catch{e.ports[0]?.postMessage(false)}
 })())
});
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||!u.href.startsWith(base))return;
 let path=(u.origin+u.pathname).slice(base.length)||'index.html';
 if(!Object.prototype.hasOwnProperty.call(integrity,path))return;
 const page=path.endsWith('.html');
 if(page&&req.mode!=='navigate')return;
 e.respondWith((async()=>{
  const c=await caches.open(key),stored=await c.match(url(path));
  let rev=u.searchParams.get('v');
  if(stored&&(!rev||rev==='280'||rev==='280r1'||rev==='2.8.0'||!page))return stored;
  let res;
  try{
   res=await fetch(req);
   if(res.ok){
    if(await check(res,integrity[path]))try{await c.put(url(path),res.clone())}catch{}
    return res
   }
  }catch{}
  if(stored)return stored;
  if(path==='offline.html'){
   let main=await c.match(url('index.html'));
   if(main)return main
  }
  return res||Response.error()
 })())
})
