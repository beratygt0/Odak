'use strict'

const CACHE='odak-shell-44db30d7ece66b53'
const INTEGRITY={"/":"sha256-SMR+/4t5VRkZBgj1uM7fYvBPF0Lyo4loC4FZisphSSo=","/manifest.webmanifest":"sha256-i7d4K9poJTWoeLoNv6rJzpVnju/ld1te+D2fl+19pEw=","/app.css?v=324c01ec6b7b76cd":"sha256-MkwB7Gt7ds3kHsOeNO8TJjTKcsn4k/lvh2C6sxpLhsI=","/study.css?v=82a63107b2be65de":"sha256-gqYxB7K+Zd6eSpI/LClfNv04koJbdfKjNUeSOR7+BGU=","/groups.css?v=94a51d7e3fe738c2":"sha256-lKUdfj/nOMIfyJDw5dmc1Cf2+MOmfy2mqpnOwEo4Ido=","/startup.js?v=dbcfb391cef0e2ff":"sha256-28+zkc7w4v/0N+MHQ1qu29WW1jt6Sw8jZiY45o4g9oQ=","/app.js?v=48e781e83c22a339":"sha256-SOeB6Dwiozl/N5WqKu0WSYBoQEZginJKDnIEO1hkHgc=","/pwa.js?v=ccbc0aff1a467813":"sha256-zLwK/xpGeBMz2iSHEynlG2FOZ7znjUqe+1xqw8xI78U=","/profile.js?v=e4128ed1281645a3":"sha256-5BKO0SgWRaO7FYziwuyx7TIR83lS8y/cBP5ut511+q8=","/lessons.js?v=4b8185db18923bfd":"sha256-S4GF2xiSO/3G4V/y7Do/QvGQAT6lSk5wIi0YasUrw0s=","/resources.js?v=193f220dc7aba699":"sha256-GT8iDcerppkKf8xeyHySeivOYAs8b67mv6IjfOMC4SI=","/sessions.js?v=b2f5cb376f754447":"sha256-svXLN291REd6vtPK9LWhEqzWWE491wL2U3picwxp07M=","/analytics.js?v=0074892bcda3e66c":"sha256-AHSJK82j5mwiPtLYN2G9NDUAriXgAX2LBwyMwREDxaU=","/exams.js?v=a6e131068c777768":"sha256-puExBox3d2jsaHVMHIRoAFu1+y/LfLieLwoyDFw1c9Q=","/theme.js?v=b6e70f33c50f639e":"sha256-tucPM8UPY57ciZMfm0pbl0oGMufez1leapglsK8uRgA=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=78512a4ac323cf5d":"sha256-eFEqSsMjz10mUFLOw9VNls13IZHOyC7zRy6ESkpbII4=","/auth.js?v=135366e08916749a":"sha256-E1Nm4IkWdJoUIsY41XOxl01S2IiWtnQ9roTLqPtZMpU=","/sync.js?v=5009215c5ae1e2eb":"sha256-UAkhXFrh4us9FQAXlyebeM2mDUpqUAyJX4X6D0KYLsM=","/galaxy.js?v=b620eaf7125f73bc":"sha256-tiDq9xJfc7wcrBOvC0oILrGJPa3JSGQD6kxctu0qce0=","/groups.js?v=b196b7cd36f14aa5":"sha256-sZa3zTbxSqW+vz41MaDu7J9j0dGzq6Rtal8gqHDRmGI=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
// Pages may inject analytics into HTML. Production caches an unmodified
// copy of the public shell and uses its original integrity fingerprint.
const OFFLINE_PAGE='/'
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=324c01ec6b7b76cd',
 '/study.css?v=82a63107b2be65de',
 '/groups.css?v=94a51d7e3fe738c2',
 '/startup.js?v=dbcfb391cef0e2ff',
 '/app.js?v=48e781e83c22a339',
 '/pwa.js?v=ccbc0aff1a467813',
 '/profile.js?v=e4128ed1281645a3',
 '/lessons.js?v=4b8185db18923bfd',
 '/resources.js?v=193f220dc7aba699',
 '/sessions.js?v=b2f5cb376f754447',
 '/analytics.js?v=0074892bcda3e66c',
 '/exams.js?v=a6e131068c777768',
 '/theme.js?v=b6e70f33c50f639e',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=78512a4ac323cf5d',
 '/auth.js?v=135366e08916749a',
 '/sync.js?v=5009215c5ae1e2eb',
 '/galaxy.js?v=b620eaf7125f73bc',
 '/groups.js?v=b196b7cd36f14aa5',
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
