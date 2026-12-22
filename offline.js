'use strict'
// A trusted browser may retain one account's last acknowledged packed workspace.
// No password or Firebase token is stored by this module.
const offlineAccessKey='odak.offline.access.v2',offlineSignoutKey='odak.offline.signout.v1'
let offlineOnly=false,offlineLease='',offlineOpening=null,offlineResuming=false,offlineCacheReady=false
const networkOffline=()=>typeof navigator!=='undefined'&&navigator.onLine===false
function offlineAccess(){
 try{
  const access=JSON.parse(localStorage.getItem(offlineAccessKey)||'null')
  return typeof access?.uid==='string'&&typeof access?.lease==='string'?access:null
 }catch{return null}
}
function offlineAccessMatches(uid,lease=offlineLease){
 const access=offlineAccess()
 return !!access&&access.uid===uid&&access.lease===lease
}
function offlineDb(){
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==='undefined')return reject(Error('Cihaz depolaması kullanılamıyor.'))
  const request=indexedDB.open('odak-offline-v2',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('workspaces')
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
  request.onblocked=()=>reject(Error('Cihaz depolaması başka bir sekmede kullanılıyor.'))
 })
}
async function offlineTransaction(mode,action){
 const connection=await offlineDb()
 return new Promise((resolve,reject)=>{
  let result
  try{
   const transaction=connection.transaction('workspaces',mode),store=transaction.objectStore('workspaces')
   transaction.oncomplete=()=>{connection.close();resolve(result)}
   transaction.onabort=transaction.onerror=()=>{connection.close();reject(transaction.error||Error('Cihaz kaydı tamamlanamadı.'))}
   action(store,value=>{result=value})
  }catch(e){connection.close();reject(e)}
 })
}
function readOfflineCache(lease){
 return offlineTransaction('readonly',(store,done)=>{const request=store.get(lease);request.onsuccess=()=>done(request.result)})
}
// WebKit storage may be suspended on a cold launch. Bound only the read;
// a late result cannot open a second workspace after online fallback.
async function readOfflineCacheForStartup(lease){
 let timer
 try{return await Promise.race([readOfflineCache(lease),new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error('Cihaz kaydı zaman aşımına uğradı.')),2500)
 })])}
 finally{clearTimeout(timer)}
}
function removeOfflineCache(lease){
 if(!lease)return Promise.resolve()
 return offlineTransaction('readwrite',store=>{store.delete(lease)}).catch(()=>{})
}
function revokeOfflineAccess(uid){
 const access=offlineAccess()
 if(!access||uid&&access.uid!==uid)return
 // Disable reopening synchronously before asynchronously removing the retained record.
 try{localStorage.removeItem(offlineAccessKey)}catch{}
 offlineCacheReady=false
 void removeOfflineCache(access.lease)
}
function setOfflineAccess(uid,keep){
 if(!keep){revokeOfflineAccess();return false}
 const existing=offlineAccess()
 if(existing?.uid===uid)return true
 revokeOfflineAccess()
 try{localStorage.setItem(offlineAccessKey,JSON.stringify({uid,lease:crypto.randomUUID()}));return true}
 catch{return false}
}
async function rememberOfflineChoice(user,keep){
 if(!user?.uid)return
 if(setOfflineAccess(user.uid,keep)&&typeof db!=='undefined'&&db&&workspaceUid===user.uid&&baseSnapshot)
  await cacheOfflineBase(baseSnapshot,revision,sessionId,workspaceUid)
}
async function cacheOfflineBase(snapshot,rev,sid,uid){
 const access=offlineAccess()
 if(!access||access.uid!==uid||!snapshot||rev<1||offlineOnly||!sessionCurrent(sid,uid))return false
 try{
  const content=await packState(JSON.stringify(snapshot))
  if(!sessionCurrent(sid,uid)||!offlineAccessMatches(uid,access.lease))return false
  const record={format:2,uid,revision:rev,content}
  await offlineTransaction('readwrite',(store,done)=>{
   const request=store.get(access.lease)
   request.onsuccess=()=>{
    // Another tab may already have stored a newer acknowledged revision.
    if(!request.result||request.result.revision<=rev)store.put(record,access.lease)
    done(true)
   }
  })
  if(!offlineAccessMatches(uid,access.lease)){void removeOfflineCache(access.lease);return false}
  if(sessionCurrent(sid,uid))offlineCacheReady=true
  return true
 }catch{if(sessionCurrent(sid,uid))offlineCacheReady=false;return false}
}
function markPendingSignout(){
 try{localStorage.setItem(offlineSignoutKey,'1')}catch{}
}
function pendingSignout(){
 try{return localStorage.getItem(offlineSignoutKey)==='1'}catch{return false}
}
function clearPendingSignout(){
 try{localStorage.removeItem(offlineSignoutKey)}catch{}
}

// Old workspaces must not be imported into a fresh account after the reset.
function clearLegacyDeviceData(){
 try{
  localStorage.removeItem('odak.offline.access.v1')
  for(let i=localStorage.length-1;i>=0;i--){
   const key=localStorage.key(i)
   if(key?.startsWith('odak.pending.v1.'))localStorage.removeItem(key)
  }
 }catch{}
 try{if(typeof indexedDB?.deleteDatabase==='function')indexedDB.deleteDatabase('odak-offline-v1')}catch{}
}
