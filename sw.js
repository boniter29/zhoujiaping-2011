// Never cache unrelated resources. Content-addressed assets live in IndexedDB.
const base=self.registration.scope,ns='zhoujiaping:'+new URL(base).pathname+':',
  key=ns+'512e803dac5d9aa2',url=part=>new URL(part,base).href;
const integrity={"index.html":"2c819962164e3d94f5023cf60241038149f44aed6c9cc0d46b331180af0d23fd","offline.html":"6d4b63aa7cca8a9f9e9581125c6ca674b972e43d1abd8b16500ec3217924faea","poster.webp":"3e7a886cb804bb66677f403f61829243f9d1193a17b6fe671c050415641f333e","app.webmanifest":"b96385f71e450d34fb4dee42d6d64d1355dbac3dcdb9a7f70f347e15c0979402","icon192.png":"67236213b0e27a26c061a3a5e454deb280c3dc15c210dcf2ac7c579bd1a4488e","icon512.png":"c06de481d73c5b08ba21114c979d65ace4df39bf576f1df570f04ff2f471dde7","download.html":"663fcfcf1cb1589c5c6b23c027ea32c46732a4d190f359eb4ca56181260c928b"};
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
   const requestURL=address+(i?'?v=512e803dac5d9aa2':'');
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
 if(!['index.html','offline.html','download.html'].includes(path)||e.data?.type!=='remember270')return;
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
  if(stored&&(!rev||rev==='270'||rev==='2.7.0'||!page))return stored;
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
