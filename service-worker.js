'use strict'

const CACHE='odak-shell-cfe1c904cdd42191'
const INTEGRITY={"/":"sha256-8U8GstEqNhbObw59c3ke0o7vBAvUzr4BPeabESEgrLA=","/manifest.webmanifest":"sha256-i7d4K9poJTWoeLoNv6rJzpVnju/ld1te+D2fl+19pEw=","/app.css?v=0fce85a1c82a7098":"sha256-D86FocgqcJhKLD1tapv66df0TSGZ+5ZOZ1Wg7O2rK3k=","/study.css?v=bbc9eacae43efb97":"sha256-u8nqyuQ++5eYQ1qMOY50cg22s8U/7VpGI8PYk4GfpaY=","/startup.js?v=dbcfb391cef0e2ff":"sha256-28+zkc7w4v/0N+MHQ1qu29WW1jt6Sw8jZiY45o4g9oQ=","/app.js?v=e37ad2f95cf4ae0a":"sha256-43rS+Vz0rgrjCKdjoPVSEAXnpy4NbJgFykRaLz9IOwM=","/pwa.js?v=25581ea2a9b62880":"sha256-JVgeoqm2KIBV5HVUDKtLVRGDO9KmSVzr3gt2W0C42FI=","/profile.js?v=f65975abed4af50d":"sha256-9ll1q+1K9Q2mZJUC+gF0bW3K6mB/b7tqCIvKTt06KRw=","/lessons.js?v=7b3bb18f347b3f55":"sha256-ezuxjzR7P1W0F2O05m0Fm5p4/AiOyNAQdadlCQVMiI0=","/resources.js?v=2278ebcf9ee71009":"sha256-Injrz57nEAnRmN7yofxcJTHInu2KroQHGAr9SoReAns=","/sessions.js?v=6fd576d550ce9c01":"sha256-b9V21VDOnAGOtL7B7eoG9A+Ba9nud044vjoBH5MtdCM=","/analytics.js?v=82f6626870b05df6":"sha256-gvZiaHCwXfZVuwNKMEWu7QlB+xTznV1rpMPq+meUsrU=","/exams.js?v=516401b727af86f3":"sha256-UWQBtyevhvOaDgvaiSvB+Gfw9mK8wnwQ6GwOygqFHuw=","/theme.js?v=76bad5478627fb28":"sha256-drrVR4Yn+ygtg3CD+BCdKD2gMMdQNqu8Xelprf7GLsE=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=c36db37a5450ce7d":"sha256-w22zelRQzn1GfXePOezjasV7fgNqsKVBriSahzUAEUY=","/auth.js?v=f0093a7635857e6a":"sha256-8Ak6djWFfmrp1YN48OE39I6lF387lNT9rsoVe15rVSY=","/sync.js?v=206970c38d292698":"sha256-IGlww40pJphUdBHM//90VSuJ1WseQe14DLHza2vlOhM=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=0fce85a1c82a7098',
 '/study.css?v=bbc9eacae43efb97',
 '/startup.js?v=dbcfb391cef0e2ff',
 '/app.js?v=e37ad2f95cf4ae0a',
 '/pwa.js?v=25581ea2a9b62880',
 '/profile.js?v=f65975abed4af50d',
 '/lessons.js?v=7b3bb18f347b3f55',
 '/resources.js?v=2278ebcf9ee71009',
 '/sessions.js?v=6fd576d550ce9c01',
 '/analytics.js?v=82f6626870b05df6',
 '/exams.js?v=516401b727af86f3',
 '/theme.js?v=76bad5478627fb28',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=c36db37a5450ce7d',
 '/auth.js?v=f0093a7635857e6a',
 '/sync.js?v=206970c38d292698',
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
 if(event.data?.type==='GET_RELEASE'){event.ports?.[0]?.postMessage({release:CACHE});return}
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
