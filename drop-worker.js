const cacheName='primex-drop-2'
const files=['drop.html','drop.css?v=2','primex.css','inter.woff2','mark.svg','plane.svg','icons.js','peerjs.min.js','drop-qr.js','drop-zip.js','drop-scan.js','drop.js?v=2','drop-link.js?v=2','drop-files.js?v=2']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!files.some(f=>new URL(f,self.location).pathname===url.pathname)||url.origin!==location.origin)return
 if(!url.pathname.endsWith('/drop.html')&&!e.clientId)return
 e.respondWith((async()=>{
  if(!url.pathname.endsWith('/drop.html')){
   const client=await self.clients.get(e.clientId)
   if(!client||!new URL(client.url).pathname.endsWith('/drop.html'))return fetch(e.request)
  }
  const cache=await caches.open(cacheName)
  try{const response=await fetch(e.request);if(response.ok)return response}catch{}
  return await cache.match(e.request,{ignoreSearch:true})||Response.error()
 })())
})
