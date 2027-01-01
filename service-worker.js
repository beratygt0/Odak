'use strict'

const CACHE='odak-shell-f353da468f42b501'
const INTEGRITY={"/":"sha256-hVeiqGs8dvNvXYf1x/jQhC26GA01A4AskXBEZH79GAI=","/manifest.webmanifest":"sha256-kOVzb12SYN3YXg9tCopF5TUNvvVd0G42G41kONBA2Ac=","/app.css?v=f12d75f1c53cf958":"sha256-8S118cU8+VigyYqKWjqZOnNQgmXYRGmtxXSzqQn7Ylo=","/study.css?v=826b69977a1fbfc6":"sha256-gmtpl3ofv8apWwb1Nv449M6S4k6kkj1DxxzJznBrYEI=","/groups.css?v=e58fb278336b507e":"sha256-5Y+yeDNrUH6lhwWPWSFHqwnhfbSiQwkQ3YUxuO4ERdY=","/intro.css?v=6497b64b97b914ad":"sha256-ZJe2S5e5FK2KkVBDo9WDFgeo8wix4/wSU4Xz66+k5Sk=","/startup.js?v=a6f3d781773fd1a7":"sha256-pvPXgXc/0adQcwjdbmenz/jkb0TCahBx+SF55V7bY0Y=","/app.js?v=8effe164a95da3de":"sha256-jv/hZKldo96OARC9pqoHInD/i53YIZeyIxthr8kKzcw=","/pwa.js?v=0220fdfccfb35b82":"sha256-AiD9/M+zW4K3yEqxKGnt14KZyQPPP4e2sS22/pKvn4o=","/profile.js?v=ebefa2352f72cb32":"sha256-6++iNS9yyzK6BmyDi7mmnSfUDBYMzgn2aN6lt+RYiAI=","/lessons.js?v=4b8185db18923bfd":"sha256-S4GF2xiSO/3G4V/y7Do/QvGQAT6lSk5wIi0YasUrw0s=","/resources.js?v=37553965e596ef7c":"sha256-N1U5ZeWW73xN/UIKbqi0QjJ7nkHZepECTBXju8zw2ZU=","/sessions.js?v=ccba1384d061b639":"sha256-zLoThNBhtjmfwBlnbHfWuikIH70ihvlH+CkwEDgbocQ=","/analytics.js?v=f9aa19ae38fa311d":"sha256-+aoZrjj6MR2cOoFo72t19ySw0lqjQt15gryZOSYT06c=","/exams.js?v=efc59edd9a3e8225":"sha256-78We3Zo+giXoksZbqzmw1x3NhLO+flPqz4ahkv/7l4Q=","/ranking.js?v=cba7faba300161b8":"sha256-y6f6ujABYbgwkgluD5g11BwYoQYvckrIW7SkxkCL9rM=","/examclock.js?v=b9ddd9b1c59c3077":"sha256-ud3ZscWcMHc1M81IVehI4yVZX8DAAluPKQ4bXWcSdVY=","/theme.js?v=b6e70f33c50f639e":"sha256-tucPM8UPY57ciZMfm0pbl0oGMufez1leapglsK8uRgA=","/firebase-config.js?v=764de30780eb75be":"sha256-dk3jB4Drdb6jC1hglXtC0aMGtJliuFie2tBn1b5bfjs=","/offline.js?v=78512a4ac323cf5d":"sha256-eFEqSsMjz10mUFLOw9VNls13IZHOyC7zRy6ESkpbII4=","/auth.js?v=4a543f0204015e98":"sha256-SlQ/AgQBXpjq7EaRQsuT17hu/Nqc3MDv8/W/1dhVfC8=","/sync.js?v=664f16c95f706a3d":"sha256-Zk8WyV9waj02VqlG9AyeUKnp7rHxDdk30zcLSF0q9rA=","/galaxy.js?v=c24ecd6e3b4b3617":"sha256-wk7NbjtLNhf1frynkvwWOS9N15Wp8AApHvAqVpyWj+w=","/groups.js?v=c369a68f1019c289":"sha256-w2mmjxAZwolo7g28h9uPxO8o8wokuzA+CvRefGo9DLQ=","/intro.js?v=001ff3c75914131a":"sha256-AB/zx1kUExq0bxYTGBt66BdfYu6XbcJGzLO3z8VaPeA=","/icon.svg":"sha256-G+uOPS8ouKK2Vt5+F9RSk7cMcYweH76Dd9QAXzRLjiA=","/mars.svg":"sha256-5G3lUydT7EMo8PisnypWP3jGRWWt3dq7GIYAHHVHuIg=","/neptune.svg":"sha256-oaVSfJbZR6m5OGz5H6NiVkrPGhjhimzzgq7HSXKn5Lk=","/night.svg?v=3":"sha256-92Ez5zz4wx1cfny8XGOUTg0RmTX8yDYAwKXcfQjpLrQ=","/odak-pwa.svg":"sha256-F2/8bSAVg3yYW6TyCFpUHen5Bw3MH5I2osQbySBgglY=","/odak-180.png":"sha256-TnZW+xGr+vUtlezwW8kKh7KmxDVCaaPUnzpBaORix0A=","/odak-192.png":"sha256-GOq5BUnARCLjOgHPPabkz3ik6NCKu8JceEsLyysPC28=","/odak-512.png":"sha256-/dcstQBGQbPh4knSattOTDOPOeiNOiUUoYqGTL/kKW0=","/odak-maskable-512.png":"sha256-2Uc1l0y8lZzddK8EtVa8utkOVxnOIBXsoPaVVaOZg3Y="}
// Pages may inject analytics into HTML. Production caches an unmodified
// copy of the public shell and uses its original integrity fingerprint.
const OFFLINE_PAGE='/'
const SHELL=[
 '/',
 '/manifest.webmanifest',
 '/app.css?v=f12d75f1c53cf958',
 '/study.css?v=826b69977a1fbfc6',
 '/groups.css?v=e58fb278336b507e',
 '/intro.css?v=6497b64b97b914ad',
 '/startup.js?v=a6f3d781773fd1a7',
 '/app.js?v=8effe164a95da3de',
 '/pwa.js?v=0220fdfccfb35b82',
 '/profile.js?v=ebefa2352f72cb32',
 '/lessons.js?v=4b8185db18923bfd',
 '/resources.js?v=37553965e596ef7c',
 '/sessions.js?v=ccba1384d061b639',
 '/analytics.js?v=f9aa19ae38fa311d',
 '/exams.js?v=efc59edd9a3e8225',
 '/ranking.js?v=cba7faba300161b8',
 '/examclock.js?v=b9ddd9b1c59c3077',
 '/theme.js?v=b6e70f33c50f639e',
 '/firebase-config.js?v=764de30780eb75be',
 '/offline.js?v=78512a4ac323cf5d',
 '/auth.js?v=4a543f0204015e98',
 '/sync.js?v=664f16c95f706a3d',
 '/galaxy.js?v=c24ecd6e3b4b3617',
 '/groups.js?v=c369a68f1019c289',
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
