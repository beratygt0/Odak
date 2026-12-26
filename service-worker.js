'use strict'

const CACHE='odak-shell-e360e2724d8d8c88'
const INTEGRITY={"/":"sha256-3g3FMcqMj5wlsV5GyS1zzfkDZk8dEbeG1SzOUFKdc4E=","/manifest.webmanifest":"sha256-kOVzb12SYN3YXg9tCopF5TUNvvVd0G42G41kONBA2Ac=","/app.css?v=324c01ec6b7b76cd":"sha256-MkwB7Gt7ds3kHsOeNO8TJjTKcsn4k/lvh2C6sxpLhsI=","/study.css?v=82a63107b2be65de":"sha256-gqYxB7K+Zd6eSpI/LClfNv04koJbdfKjNUeSOR7+BGU=","/groups.css?v=e1b67c68992211ef":"sha256-4bZ8aJkiEe/XM62IfuaHx4B+dMx2uUfIWVgJC9sDXo8=","/intro.css?v=6497b64b97b914ad":"sha256-ZJe2S5e5FK2KkVBDo9WDFgeo8wix4/wSU4Xz66+k5Sk=","/startup.js?v=a6f3d781773fd1a7":"sha256-pvPXgXc/0adQcwjdbmenz/jkb0TCahBx+SF55V7bY0Y=","/app.js?v=48e781e83c22a339":"sha256-SOeB6Dwiozl/N5WqKu0WSYBoQEZginJKDnIEO1hkHgc=","/pwa.js?v=0220fdfccfb35b82":"sha256-AiD9/M+zW4K3yEqxKGnt14KZyQPPP4e2sS22/pKvn4o=","/profile.js?v=3a572c3cbcf8cbbc":"sha256-OlcsPLz4y7wfgknxqSdtJRuewUxvUIuJHxu5p4qv9/o=","/lessons.js?v=4b8185db18923bfd":"sha256-S4GF2xiSO/3G4V/y7Do/QvGQAT6lSk5wIi0YasUrw0s=","/resources.js?v=193f220dc7aba699":"sha256-GT8iDcerppkKf8xeyHySeivOYAs8b67mv6IjfOMC4SI=","/sessions.js?v=b2f5cb376f754447":"sha256-svXLN291REd6vtPK9LWhEqzWWE491wL2U3picwxp07M=","/analytics.js?v=0074892bcda3e66c":"sha256-AHSJK82j5mwiPtLYN2G9NDUAriXgAX2LBwyMwREDxaU=","/exams.js?v=a6e131068c777768":"sha256-puExBox3d2jsaHVMHIRoAFu1+y/LfLieLwoyDFw1c9Q=","/theme.js?v=b6e70f33c50f639e":"sha256-tucPM8UPY57ciZMfm0pbl0oGMufez1leapglsK8uRgA=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=78512a4ac323cf5d":"sha256-eFEqSsMjz10mUFLOw9VNls13IZHOyC7zRy6ESkpbII4=","/auth.js?v=4a543f0204015e98":"sha256-SlQ/AgQBXpjq7EaRQsuT17hu/Nqc3MDv8/W/1dhVfC8=","/sync.js?v=7b19faf1b5649f6e":"sha256-exn68bVkn26oN4AnI6gRAn1RZ7nF+1jfLxLODQcOrtk=","/galaxy.js?v=beed6ed19af2d725":"sha256-vu1u0Zry1yX2I9dL5kwhAZPXa/UXP9RW4QwrplQNrk4=","/groups.js?v=b8a3091707cb8656":"sha256-uKMJFwfLhlY2Setq9D9D9WEL3K/vadqX2lYRWYpVNfw=","/intro.js?v=001ff3c75914131a":"sha256-AB/zx1kUExq0bxYTGBt66BdfYu6XbcJGzLO3z8VaPeA=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
// Pages may inject analytics into HTML. Production caches an unmodified
// copy of the public shell and uses its original integrity fingerprint.
const OFFLINE_PAGE='/'
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=324c01ec6b7b76cd',
 '/study.css?v=82a63107b2be65de',
 '/groups.css?v=e1b67c68992211ef',
 '/intro.css?v=6497b64b97b914ad',
 '/startup.js?v=a6f3d781773fd1a7',
 '/app.js?v=48e781e83c22a339',
 '/pwa.js?v=0220fdfccfb35b82',
 '/profile.js?v=3a572c3cbcf8cbbc',
 '/lessons.js?v=4b8185db18923bfd',
 '/resources.js?v=193f220dc7aba699',
 '/sessions.js?v=b2f5cb376f754447',
 '/analytics.js?v=0074892bcda3e66c',
 '/exams.js?v=a6e131068c777768',
 '/theme.js?v=b6e70f33c50f639e',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=78512a4ac323cf5d',
 '/auth.js?v=4a543f0204015e98',
 '/sync.js?v=7b19faf1b5649f6e',
 '/galaxy.js?v=beed6ed19af2d725',
 '/groups.js?v=b8a3091707cb8656',
 '/intro.js?v=001ff3c75914131a',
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
