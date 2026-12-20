'use strict'

const CACHE='odak-shell-b837dac3494859b9'
const INTEGRITY={"/":"sha256-JvgHSi16ykUPaMxfWq4UQzz1TwCfP083gyBQgEjSOUM=","/manifest.webmanifest":"sha256-i7d4K9poJTWoeLoNv6rJzpVnju/ld1te+D2fl+19pEw=","/app.css?v=8i3":"sha256-D86FocgqcJhKLD1tapv66df0TSGZ+5ZOZ1Wg7O2rK3k=","/study.css?v=9b4":"sha256-udKImgKZb1pQpxabMEQUOMnP8TsK5yfnKoPsxtjtFKM=","/startup.js?v=8i3":"sha256-YMc5BVfsvfS4J02UUJEmb6au2T5Xl7BvQ1PabYEAXIw=","/app.js?v=9b4":"sha256-e1sIsStMG/SkyGxMbFpr3XiFNVzuTNSr63uA2WR3otw=","/pwa.js?v=9b4":"sha256-iLbqPlOUQaDo464KlsLFyd1nKkseyTSfj53Rzg4do3U=","/profile.js?v=8i3":"sha256-9ll1q+1K9Q2mZJUC+gF0bW3K6mB/b7tqCIvKTt06KRw=","/lessons.js?v=8i3":"sha256-9m/xU1fvXGTXL+X41Q5ikePT41By2FknZ2HbUR897Lo=","/resources.js?v=8i3":"sha256-8KMdnSmd/W0tyT7LEbh3Q02NCVQgOliXa3JX5KHOmdU=","/sessions.js?v=9b2":"sha256-HfaRHLXuSpuMefMptui4KL0z1MCYAWdDid758xDUUwE=","/analytics.js?v=8i3":"sha256-gvZiaHCwXfZVuwNKMEWu7QlB+xTznV1rpMPq+meUsrU=","/exams.js?v=8i3":"sha256-UWQBtyevhvOaDgvaiSvB+Gfw9mK8wnwQ6GwOygqFHuw=","/theme.js?v=8i3":"sha256-drrVR4Yn+ygtg3CD+BCdKD2gMMdQNqu8Xelprf7GLsE=","/firebase-config.js?v=9a1":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=9b3":"sha256-w22zelRQzn1GfXePOezjasV7fgNqsKVBriSahzUAEUY=","/auth.js?v=9b4":"sha256-lZ96vJsWPbncIhQ3We105UAr91kWaLiJhD+A/EAi6x0=","/sync.js?v=9b4":"sha256-88m6/PVrpnuKUUa+vldPZjyrMo2epsPDGvPKwX5B3A0=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=8i3',
 '/study.css?v=9b4',
 '/startup.js?v=8i3',
 '/app.js?v=9b4',
 '/pwa.js?v=9b4',
 '/profile.js?v=8i3',
 '/lessons.js?v=8i3',
 '/resources.js?v=8i3',
 '/sessions.js?v=9b2',
 '/analytics.js?v=8i3',
 '/exams.js?v=8i3',
 '/theme.js?v=8i3',
 '/firebase-config.js?v=9a1',
 '/offline.js?v=9b3',
 '/auth.js?v=9b4',
 '/sync.js?v=9b4',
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
   try{
    const response=await fetch(request,{cache:'no-store',...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(3500)}:{})})
    if(response.ok)return response
   }catch{}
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
