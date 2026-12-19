'use strict'

const CACHE='odak-shell-de5718db2178d4b7'
const INTEGRITY={"/":"sha256-Un5lFP14SWFDGFavscq+3im8a1K3QZLbhFNUfZrev/E=","/manifest.webmanifest":"sha256-pdZ4jZRKePInoV9gmFWJQVdTwz20Jxe2Pmk76J+gFqo=","/app.css?v=8i3":"sha256-0/v2gIteBSWafRDUc/b32nxyCdyhEyKfSTOpghsydkc=","/study.css?v=9a1":"sha256-KxmqNNagErI7aClf8sDrFDhnxNDTtRfaC+4sqGIg3PU=","/startup.js?v=8i3":"sha256-ZmM3j75CDqwZh3gMMygg1jI+brHx3CJzgrkrto76X5A=","/app.js?v=8i3":"sha256-JBW6R5baFGcfVaOOyFBjGz2sSXgoNgueWMpiPErMjrQ=","/pwa.js?v=8i3":"sha256-6/PMhxL7KOawlc8wuZ7r/np3/6bCS6hbHH+Zm93SWK4=","/profile.js?v=8i3":"sha256-Dex/hO6+AkHaFb+DgHzBho8TK3+JrKJc3OAhXDg3ugc=","/lessons.js?v=8i3":"sha256-zbrHoxiXwIXuzxVqCBwP0a53A3vhwUCaq5+WBR5wceE=","/resources.js?v=8i3":"sha256-0t65QNhYYMOpr7kDYigJS4/bHCAbN5LC7ykO5mMmkeE=","/sessions.js?v=8i3":"sha256-h1bjxxbO4r9HLxl44mrJn0aRkw/3Ib1atGwcy7Wxsvk=","/analytics.js?v=8i3":"sha256-CN66LUNyRD+/Wvk94g2Gc/txxkYXhvSNDe+lyRCuIe8=","/exams.js?v=8i3":"sha256-+jU7LZQAVABr6PUze5bBVKEQd4b9vP5uohR+BmbouJw=","/theme.js?v=8i3":"sha256-i/QLjbWIbuyDKfLEk/rPRabrA8CT0vY8PIxb/1O2DZA=","/firebase-config.js?v=9a1":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/auth.js?v=9a1":"sha256-doFO8pxkL0nH8mT0bQ1wQ3tGpxI6sJD4sjJ5NblWdNE=","/sync.js?v=9a1":"sha256-VVKeYaI6miEjdfLwCyIO5jBOmBpOMMkDg3EezzIYSoY=","/icon.svg":"sha256-kHhteW5XgMlA2RGgr903lg/JQjnkatXvn3XMjVA08g0=","/mars.svg":"sha256-O2x4bAcwV82nSYQ7dwIOAsAJjjjzQon0HVR6HNzs9LQ=","/neptune.svg":"sha256-L6w7jEOz5cnrx4Mh8IBwwOlxFUeF4udrSn807f/0TgI=","/night.svg?v=3":"sha256-ad8E9KpOKamAqUQs/aDwiSurdndf8dWJ5EX3Yo7Q0VM=","/odak-pwa.svg":"sha256-N+ns7RYAjkRZItIoDTdX3iQLm+RcYEj5wHnuKYijvCM=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=8i3',
 '/study.css?v=9a1',
 '/startup.js?v=8i3',
 '/app.js?v=8i3',
 '/pwa.js?v=8i3',
 '/profile.js?v=8i3',
 '/lessons.js?v=8i3',
 '/resources.js?v=8i3',
 '/sessions.js?v=8i3',
 '/analytics.js?v=8i3',
 '/exams.js?v=8i3',
 '/theme.js?v=8i3',
 '/firebase-config.js?v=9a1',
 '/auth.js?v=9a1',
 '/sync.js?v=9a1',
 '/icon.svg',
 '/mars.svg',
 '/neptune.svg',
 '/night.svg?v=3',
 '/odak-pwa.svg',
 '/odak-180.png',
 '/odak-192.png',
 '/odak-512.png',
 '/odak-maskable-512.png'
]
const shellURLs=new Set(SHELL.map(path=>new URL(path,self.location.origin).href))

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  try{await cache.addAll(SHELL.map(path=>new Request(new URL(path,self.location.origin),{cache:'reload',integrity:INTEGRITY[path]})))}
  catch(error){await caches.delete(CACHE);throw error}
 })())
})

self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys()
  await Promise.all(names.filter(name=>name.startsWith('odak-shell-')&&name!==CACHE).map(name=>caches.delete(name)))
  await self.clients.claim()
 })())
})

self.addEventListener('message',event=>{
 if(event.data?.type==='SKIP_WAITING')self.skipWaiting()
})

self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 if(url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return

 if(request.mode==='navigate'&&url.pathname==='/'){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE)
   const shell=await cache.match(new URL('/',self.location.origin))
   return shell||fetch(request)
  })())
  return
 }

 if(!shellURLs.has(url.href))return
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE)
  const cached=await cache.match(request)
  if(cached)return cached
  const path=url.pathname+url.search
  const response=await fetch(new Request(request,{cache:'reload',integrity:INTEGRITY[path]}))
  if(response.ok&&response.type==='basic'){
   await cache.put(request,response.clone())
  }
  return response
 })())
})
