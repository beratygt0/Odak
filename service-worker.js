'use strict'

const CACHE='odak-shell-b834799e596e1142'
const INTEGRITY={"/":"sha256-G8cJqgOQijnVgCkdEMLeQo3IljZxUek7YDSsPFye3HQ=","/manifest.webmanifest":"sha256-kOVzb12SYN3YXg9tCopF5TUNvvVd0G42G41kONBA2Ac=","/app.css?v=f12d75f1c53cf958":"sha256-8S118cU8+VigyYqKWjqZOnNQgmXYRGmtxXSzqQn7Ylo=","/study.css?v=e41f9e629dee0b85":"sha256-5B+eYp3uC4XxC6lYUQbbS9DLHGHvI84CpwFgLF+psX4=","/groups.css?v=e58fb278336b507e":"sha256-5Y+yeDNrUH6lhwWPWSFHqwnhfbSiQwkQ3YUxuO4ERdY=","/intro.css?v=6497b64b97b914ad":"sha256-ZJe2S5e5FK2KkVBDo9WDFgeo8wix4/wSU4Xz66+k5Sk=","/startup.js?v=a6f3d781773fd1a7":"sha256-pvPXgXc/0adQcwjdbmenz/jkb0TCahBx+SF55V7bY0Y=","/app.js?v=a956e99b221de0e9":"sha256-qVbpmyId4Ol13jlpZW7PUWRuWYkMUH3z7bjOajAFbsM=","/pwa.js?v=0220fdfccfb35b82":"sha256-AiD9/M+zW4K3yEqxKGnt14KZyQPPP4e2sS22/pKvn4o=","/profile.js?v=ebefa2352f72cb32":"sha256-6++iNS9yyzK6BmyDi7mmnSfUDBYMzgn2aN6lt+RYiAI=","/lessons.js?v=4b8185db18923bfd":"sha256-S4GF2xiSO/3G4V/y7Do/QvGQAT6lSk5wIi0YasUrw0s=","/resources.js?v=82880a04c2dc15f8":"sha256-gogKBMLcFfhJlpb6La0nwmAuXjX+m8ZkVpblS9LsQT8=","/sessions.js?v=2c2f6c7d288e6e8e":"sha256-LC9sfSiObo5VJOkU6O/oTqlNwcijx80qFJHMZjHQvmg=","/analytics.js?v=f8627e9dfea17c53":"sha256-+GJ+nf6hfFMi0yueX8sqEaPlvqReoM+DrniOAOj0Znk=","/exams.js?v=f4b72c1cb2a4c371":"sha256-9LcsHLKkw3EXerY/EcjCZ42TYfc5GJ1Qis7TUva/rYw=","/ranking.js?v=85aabcf8e957043a":"sha256-haq8+OlXBDomepQjvMubygGF0jSZ/eeWB4XNYIuM3i4=","/examclock.js?v=b9ddd9b1c59c3077":"sha256-ud3ZscWcMHc1M81IVehI4yVZX8DAAluPKQ4bXWcSdVY=","/theme.js?v=b6e70f33c50f639e":"sha256-tucPM8UPY57ciZMfm0pbl0oGMufez1leapglsK8uRgA=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=78512a4ac323cf5d":"sha256-eFEqSsMjz10mUFLOw9VNls13IZHOyC7zRy6ESkpbII4=","/auth.js?v=4a543f0204015e98":"sha256-SlQ/AgQBXpjq7EaRQsuT17hu/Nqc3MDv8/W/1dhVfC8=","/sync.js?v=d6c69705776b3daf":"sha256-1saXBXdrPa/DrVKJDtEegYSD8R7Nvjf0i5SgyzNAaCs=","/galaxy.js?v=c24ecd6e3b4b3617":"sha256-wk7NbjtLNhf1frynkvwWOS9N15Wp8AApHvAqVpyWj+w=","/groups.js?v=7fee9a4de916d28d":"sha256-f+6aTekW0o1LKR/moEBd9czZvsTvjggl9yT+Hpg3rOI=","/intro.js?v=001ff3c75914131a":"sha256-AB/zx1kUExq0bxYTGBt66BdfYu6XbcJGzLO3z8VaPeA=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
// Pages may inject analytics into HTML. Production caches an unmodified
// copy of the public shell and uses its original integrity fingerprint.
const OFFLINE_PAGE='/'
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=f12d75f1c53cf958',
 '/study.css?v=e41f9e629dee0b85',
 '/groups.css?v=e58fb278336b507e',
 '/intro.css?v=6497b64b97b914ad',
 '/startup.js?v=a6f3d781773fd1a7',
 '/app.js?v=a956e99b221de0e9',
 '/pwa.js?v=0220fdfccfb35b82',
 '/profile.js?v=ebefa2352f72cb32',
 '/lessons.js?v=4b8185db18923bfd',
 '/resources.js?v=82880a04c2dc15f8',
 '/sessions.js?v=2c2f6c7d288e6e8e',
 '/analytics.js?v=f8627e9dfea17c53',
 '/exams.js?v=f4b72c1cb2a4c371',
 '/ranking.js?v=85aabcf8e957043a',
 '/examclock.js?v=b9ddd9b1c59c3077',
 '/theme.js?v=b6e70f33c50f639e',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=78512a4ac323cf5d',
 '/auth.js?v=4a543f0204015e98',
 '/sync.js?v=d6c69705776b3daf',
 '/galaxy.js?v=c24ecd6e3b4b3617',
 '/groups.js?v=7fee9a4de916d28d',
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
