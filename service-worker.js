'use strict'

const CACHE='odak-shell-49ebeecf911f5357'
const INTEGRITY={"/":"sha256-nzZql2xybYEoekNBcctm6Jkf8q9CsDjaNdh6lMLnFIM=","/manifest.webmanifest":"sha256-i7d4K9poJTWoeLoNv6rJzpVnju/ld1te+D2fl+19pEw=","/app.css?v=0f233bdbd91e4d9b":"sha256-DyM729keTZvxxnlhoerr5Ob0dgvQAPSq3RKhcGHG3NE=","/study.css?v=427e7da54417101e":"sha256-Qn59pUQXEB4QGuWZGzL4NK+KUzc2TjMmA7cjNmwZ3pM=","/startup.js?v=dbcfb391cef0e2ff":"sha256-28+zkc7w4v/0N+MHQ1qu29WW1jt6Sw8jZiY45o4g9oQ=","/app.js?v=de4090c5218238d8":"sha256-3kCQxSGCONgicSMAObmSjppJJ6zIhhkpdO5SqEXMW2I=","/pwa.js?v=b4fd40fadd2a84eb":"sha256-tP1A+t0qhOs3/aJaQHb9FcY/3FZCQMZo9IVdMNv13SY=","/profile.js?v=6e1705ab4cf48ac9":"sha256-bhcFq0z0islxCegJ5lyPUpFuiqhUUbkGxgWxjWIcNdM=","/lessons.js?v=79c2047b26d54423":"sha256-ecIEeybVRCPI2cz4ID7UxmU/PsWrhkkln62pJ4Ouq1A=","/resources.js?v=2278ebcf9ee71009":"sha256-Injrz57nEAnRmN7yofxcJTHInu2KroQHGAr9SoReAns=","/sessions.js?v=15dc411283df2247":"sha256-FdxBEoPfIkdtRIpbF7IIVH9ff4IzFSDE8ycVYbTr9NQ=","/analytics.js?v=77d870b3f0ee3996":"sha256-d9hws/DuOZYUt5ZLpsLRJg3Bgx+N0POxQwsOfHVdGkQ=","/exams.js?v=516401b727af86f3":"sha256-UWQBtyevhvOaDgvaiSvB+Gfw9mK8wnwQ6GwOygqFHuw=","/theme.js?v=76bad5478627fb28":"sha256-drrVR4Yn+ygtg3CD+BCdKD2gMMdQNqu8Xelprf7GLsE=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=78512a4ac323cf5d":"sha256-eFEqSsMjz10mUFLOw9VNls13IZHOyC7zRy6ESkpbII4=","/auth.js?v=9c067ae5f76f6805":"sha256-nAZ65fdvaAWVpuxd0HE+c7vofpGZGENuzpwacuAGJRA=","/sync.js?v=28e4ec94b83b5319":"sha256-KOTslLg7Uxkw0WNwYNN2TKL9Z89HWYIJ/I4HI1pCxbQ=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
// Pages may inject analytics into HTML. Production caches an unmodified
// copy of the public shell and uses its original integrity fingerprint.
const OFFLINE_PAGE='/'
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=0f233bdbd91e4d9b',
 '/study.css?v=427e7da54417101e',
 '/startup.js?v=dbcfb391cef0e2ff',
 '/app.js?v=de4090c5218238d8',
 '/pwa.js?v=b4fd40fadd2a84eb',
 '/profile.js?v=6e1705ab4cf48ac9',
 '/lessons.js?v=79c2047b26d54423',
 '/resources.js?v=2278ebcf9ee71009',
 '/sessions.js?v=15dc411283df2247',
 '/analytics.js?v=77d870b3f0ee3996',
 '/exams.js?v=516401b727af86f3',
 '/theme.js?v=76bad5478627fb28',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=78512a4ac323cf5d',
 '/auth.js?v=9c067ae5f76f6805',
 '/sync.js?v=28e4ec94b83b5319',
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
  try{await cache.addAll(SHELL.map(path=>new Request(new URL(path==='/'?OFFLINE_PAGE:path,self.location.origin),{cache:'reload',integrity:INTEGRITY[path]})))}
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
   const shell=await cache.match(new URL(OFFLINE_PAGE,self.location.origin))
   if(shell&&OFFLINE_PAGE!=='/'){
    const headers=new Headers(shell.headers)
    headers.set('Content-Type','text/html; charset=utf-8')
    headers.delete('Content-Encoding')
    headers.delete('Content-Length')
    return new Response(shell.body,{headers})
   }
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
