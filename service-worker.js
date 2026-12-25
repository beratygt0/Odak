'use strict'

const CACHE='odak-shell-a1aca6ca7e81d825'
const INTEGRITY={"/":"sha256-p5OFgtT1TNNpXeMQ0eq9HoI4J8PDmF5V3vru03M4rIc=","/manifest.webmanifest":"sha256-i7d4K9poJTWoeLoNv6rJzpVnju/ld1te+D2fl+19pEw=","/app.css?v=4329cddbaafc6d02":"sha256-QynN26r8bQIZUX2frLayxrgBzNHkOC8C5TAu1Fnp/hA=","/study.css?v=9a26ba164a5803bc":"sha256-mia6FkpYA7zbMIEtQx3cjdtMigIzOyscD0oQIx2zzxA=","/startup.js?v=dbcfb391cef0e2ff":"sha256-28+zkc7w4v/0N+MHQ1qu29WW1jt6Sw8jZiY45o4g9oQ=","/app.js?v=924787ef7cfe6190":"sha256-kkeH73z+YZDNQ/dvy8saxCbGjpeBF8Z8I2Uk9n1t1p4=","/pwa.js?v=b4fd40fadd2a84eb":"sha256-tP1A+t0qhOs3/aJaQHb9FcY/3FZCQMZo9IVdMNv13SY=","/profile.js?v=851f0a0d9c1efe16":"sha256-hR8KDZwe/ha7jusBGH56Nw7CCJkujXHugbhh0dyYCI8=","/lessons.js?v=e062706df0496ca3":"sha256-4GJwbfBJbKN6r68PQvA/g93n6tC4fYnTDcLWCK3+y7o=","/resources.js?v=41fe1594528b4501":"sha256-Qf4VlFKLRQEwbSQIfMG0gbrUQ6FuJeOAKb3xyGvSI20=","/sessions.js?v=09a041f5902f0185":"sha256-CaBB9ZAvAYVC36/KVp0ZNuuSb+bOGxqeUjJpyLVO8uY=","/analytics.js?v=5bc7dd2868423885":"sha256-W8fdKGhCOIX4/ff6RC999/VyjClEvXa269oCVeYeB3k=","/exams.js?v=5cbb1790957a2c4f":"sha256-XLsXkJV6LE/4zho/kyYJJNV08HyiiZ2nwdX8LMU1wJA=","/theme.js?v=799402de2b4e4580":"sha256-eZQC3itORYBZn1CzVgUOU8mD8MXA8KdzXIHU12u1TX8=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=78512a4ac323cf5d":"sha256-eFEqSsMjz10mUFLOw9VNls13IZHOyC7zRy6ESkpbII4=","/auth.js?v=135366e08916749a":"sha256-E1Nm4IkWdJoUIsY41XOxl01S2IiWtnQ9roTLqPtZMpU=","/sync.js?v=f69047556edea538":"sha256-9pBHVW7epTh4I2YvxQ23/6eIJFMYerh1vPHe0XgR/os=","/groups.js?v=890f9a8418420303":"sha256-iQ+ahBhCAwOR0uXv5cSoCYqPzgLtpvuqur44x3JMqqM=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
// Pages may inject analytics into HTML. Production caches an unmodified
// copy of the public shell and uses its original integrity fingerprint.
const OFFLINE_PAGE='/'
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=4329cddbaafc6d02',
 '/study.css?v=9a26ba164a5803bc',
 '/startup.js?v=dbcfb391cef0e2ff',
 '/app.js?v=924787ef7cfe6190',
 '/pwa.js?v=b4fd40fadd2a84eb',
 '/profile.js?v=851f0a0d9c1efe16',
 '/lessons.js?v=e062706df0496ca3',
 '/resources.js?v=41fe1594528b4501',
 '/sessions.js?v=09a041f5902f0185',
 '/analytics.js?v=5bc7dd2868423885',
 '/exams.js?v=5cbb1790957a2c4f',
 '/theme.js?v=799402de2b4e4580',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=78512a4ac323cf5d',
 '/auth.js?v=135366e08916749a',
 '/sync.js?v=f69047556edea538',
 '/groups.js?v=890f9a8418420303',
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
