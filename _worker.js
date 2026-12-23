const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...extra,
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}})
const storageFormat='packed-v2'
const maxPacked=1800000, maxBody=4096, envelopeOverhead=30
const jwksUrl='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const clockSkew=30
const utf=new TextEncoder()
function validatePacked(raw){
 if(!raw||raw.length>maxPacked)return null
 if(raw[0]===0&&raw[1]===123&&raw.at(-1)===125)return raw
 if(raw[0]===1&&raw.length>=19&&raw[1]===31&&raw[2]===139&&raw[3]===8)return raw
 return null
}
function packedBytes(value){return value instanceof Uint8Array?value:value instanceof ArrayBuffer?new Uint8Array(value):Uint8Array.from(value)}
// This is a single, atomic storage epoch change, not a recurring reset.
// Old deployments cannot insert or update legacy text records after the reset.
const epochCache=new WeakMap()
async function storageEpoch(db){
 let promise=epochCache.get(db)
 if(!promise){
  promise=(async()=>{
   let row
   try{row=await db.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='packed-v2'").first()}catch{}
   if(!row){
    await db.batch([
     db.prepare('CREATE TABLE IF NOT EXISTS odak_storage_meta (epoch TEXT PRIMARY KEY, reset_at INTEGER NOT NULL) WITHOUT ROWID'),
     db.prepare("DELETE FROM study WHERE typeof(content)='text' AND NOT EXISTS (SELECT 1 FROM odak_storage_meta WHERE epoch='packed-v2')"),
     db.prepare("CREATE TRIGGER IF NOT EXISTS odak_packed_insert BEFORE INSERT ON study WHEN typeof(NEW.content)!='blob' BEGIN SELECT RAISE(ABORT,'legacy_storage'); END"),
     db.prepare("CREATE TRIGGER IF NOT EXISTS odak_packed_update BEFORE UPDATE OF content ON study WHEN typeof(NEW.content)!='blob' BEGIN SELECT RAISE(ABORT,'legacy_storage'); END"),
     db.prepare("INSERT OR IGNORE INTO odak_storage_meta(epoch,reset_at) VALUES('packed-v2',unixepoch())")
    ])
    row=await db.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='packed-v2'").first()
   }
   if(!Number.isSafeInteger(row?.reset_at))throw Error('storage_epoch_missing')
   return row.reset_at
  })()
  epochCache.set(db,promise)
  promise.catch(()=>{if(epochCache.get(db)===promise)epochCache.delete(db)})
 }
 return promise
}
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
const sha256=async value=>hex(await crypto.subtle.digest('SHA-256',utf.encode(value)))

// The wire format remains packed-v2. Only D1 receives an authenticated envelope.
const vaultSchemaCache=new WeakMap(),keyCache=new WeakMap()
async function vaultSchema(db){
 let promise=vaultSchemaCache.get(db)
 if(!promise){
  promise=(async()=>{
   const row=await db.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='vault-no-backup-v1'").first()
   if(!row)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS odak_key_check (version INTEGER PRIMARY KEY, fingerprint TEXT NOT NULL) WITHOUT ROWID'),
    db.prepare("CREATE TRIGGER IF NOT EXISTS odak_vault_insert BEFORE INSERT ON study WHEN typeof(NEW.content)!='blob' OR substr(NEW.content,1,1)!=X'02' BEGIN SELECT RAISE(ABORT,'vault_required'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS odak_vault_update BEFORE UPDATE OF content ON study WHEN typeof(NEW.content)!='blob' OR substr(NEW.content,1,1)!=X'02' BEGIN SELECT RAISE(ABORT,'vault_required'); END"),
    // Remove only legacy checkpoint copies and their triggers; leave study untouched.
    db.prepare('DROP TRIGGER IF EXISTS odak_backup_insert'),
    db.prepare('DROP TRIGGER IF EXISTS odak_backup_delete'),
    db.prepare('DROP TABLE IF EXISTS study_backup'),
    db.prepare("INSERT OR IGNORE INTO odak_storage_meta(epoch,reset_at) VALUES('vault-no-backup-v1',unixepoch())")
   ])
   // Remove only obsolete request counters. No recurring rate-limit D1 writes.
   const rateTable=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='odak_rate'").first()
   const rateMarker=await db.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='rate-cleanup'").first()
   if(rateTable||rateMarker)await db.batch([
    db.prepare('DROP TABLE IF EXISTS odak_rate'),
    db.prepare("DELETE FROM odak_storage_meta WHERE epoch='rate-cleanup'")
   ])
  })()
  vaultSchemaCache.set(db,promise)
  promise.catch(()=>{if(vaultSchemaCache.get(db)===promise)vaultSchemaCache.delete(db)})
 }
 return promise
}
function activeKeyVersion(env){
 const raw=String(env.ODAK_DATA_KEY_VERSION??'1')
 if(!/^[1-9]\d{0,2}$/.test(raw)||Number(raw)>255)throw Error('storage_key_unavailable')
 return Number(raw)
}
async function masterKey(env,version){
 const secret=env['ODAK_DATA_KEY_'+version]
 if(typeof secret!=='string'||!/^[a-f0-9]{64}$/i.test(secret))throw Error('storage_key_unavailable')
 let keys=keyCache.get(env.DB)
 if(!keys){keys=new Map();keyCache.set(env.DB,keys)}
 const normalized=secret.toLowerCase(),cached=keys.get(version)
 if(cached?.secret===normalized)return cached.promise
 const promise=(async()=>{
  const fingerprint=await sha256('odak-key-check-v1:'+version+':'+normalized)
  let row=await env.DB.prepare('SELECT fingerprint FROM odak_key_check WHERE version=?').bind(version).first()
  if(!row){
   await env.DB.prepare('INSERT OR IGNORE INTO odak_key_check(version,fingerprint) VALUES(?,?)').bind(version,fingerprint).run()
   row=await env.DB.prepare('SELECT fingerprint FROM odak_key_check WHERE version=?').bind(version).first()
  }
  if(row?.fingerprint!==fingerprint)throw Error('storage_key_unavailable')
  const bytes=Uint8Array.from(normalized.match(/../g),x=>parseInt(x,16))
  return crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveKey'])
 })()
 keys.set(version,{secret:normalized,promise})
 promise.catch(()=>{if(keys.get(version)?.promise===promise)keys.delete(version)})
 return promise
}
async function accountKey(env,id,version){
 const master=await masterKey(env,version)
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:utf.encode('odak-vault-v1'),info:utf.encode(id)},master,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const aad=(id,revision,version)=>utf.encode('odak-vault-v1:'+id+':'+revision+':'+version)
async function seal(env,id,revision,content){
 const version=activeKeyVersion(env),key=await accountKey(env,id,version),iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id,revision,version)},key,content))
 const out=new Uint8Array(14+encrypted.length);out[0]=2;out[1]=version;out.set(iv,2);out.set(encrypted,14)
 return out
}
async function unseal(env,id,revision,stored){
 const bytes=packedBytes(stored)
 // Existing 8.3/8.4 BLOBs can be migrated without changing revision.
 if(bytes[0]!==2){
  const old=validatePacked(bytes)
  if(!old)throw Error('storage_corrupt')
  return {content:old,legacy:true}
 }
 if(bytes.length<envelopeOverhead+3||bytes.length>maxPacked+envelopeOverhead||!bytes[1])throw Error('storage_corrupt')
 const version=bytes[1],key=await accountKey(env,id,version)
 let content
 try{content=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(2,14),additionalData:aad(id,revision,version)},key,bytes.subarray(14)))}
 catch{throw Error('storage_corrupt')}
 if(!validatePacked(content))throw Error('storage_corrupt')
 return {content,legacy:false}
}
async function vaultReady(env){
 const version=activeKeyVersion(env)
 if(typeof env['ODAK_DATA_KEY_'+version]!=='string'||!/^[a-f0-9]{64}$/i.test(env['ODAK_DATA_KEY_'+version]))throw Error('storage_key_unavailable')
 await vaultSchema(env.DB)
 await masterKey(env,version)
}
function packedResponse(content,revision,extra={}){
 return new Response(content,{headers:{...extra,
  'Content-Type':'application/octet-stream','X-Odak-Revision':String(revision),
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Accept'
 }})
}
function vaultError(error){
 return error?.message==='storage_corrupt'?json({error:'storage_corrupt'},422):json({error:'storage_unavailable'},503)
}
async function migrateRow(env,id,row,content){
 const encrypted=await seal(env,id,row.revision,content)
 // Preserve the existing revision, without overwriting a concurrent edit.
 await env.DB.prepare("UPDATE study SET content=? WHERE id=? AND revision=? AND substr(content,1,1) IN (X'00',X'01')").bind(encrypted.buffer,id,row.revision).run()
}
async function saveVault(env,id,rev,content){
 const encrypted=await seal(env,id,rev+1,content),db=env.DB
 if(!rev)return db.prepare('INSERT OR IGNORE INTO study(id,revision,content,changed) VALUES(?,1,?,unixepoch())').bind(id,encrypted.buffer).run()
 return db.prepare('UPDATE study SET content=?,revision=revision+1,changed=unixepoch() WHERE id=? AND revision=?').bind(encrypted.buffer,id,rev).run()
}

function b64urlDecode(str){
 if(typeof str!=='string'||!/^[A-Za-z0-9_-]+$/.test(str))throw new Error('bad_b64url')
 const pad=str.length%4===0?'':'='.repeat(4-(str.length%4))
 const raw=atob(str.replace(/-/g,'+').replace(/_/g,'/')+pad)
 const out=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
 return out
}

let jwksCache={keys:null,expires:0}
async function getFirebaseJwks(fetchFn=fetch){
 const now=Date.now()
 if(jwksCache.keys&&now<jwksCache.expires)return jwksCache.keys
 const res=await fetchFn(jwksUrl,{headers:{accept:'application/json'}})
 if(!res.ok)throw new Error('jwks_fetch_failed')
 const data=await res.json()
 if(!Array.isArray(data?.keys))throw new Error('jwks_invalid')
 const maxAge=/max-age=(\d+)/i.exec(res.headers.get('cache-control')||'')
 const ttl=Math.min(Math.max(Number(maxAge?.[1]||3600),300),21600)*1000
 jwksCache={keys:data.keys,expires:now+ttl}
 return data.keys
}

async function verifyFirebaseToken(token,projectId,deps={}){
 if(typeof token!=='string'||!projectId)return null
 const parts=token.split('.')
 if(parts.length!==3)return null
 let header,payload,sig
 try{
  header=JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])))
  payload=JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])))
  sig=b64urlDecode(parts[2])
 }catch{return null}
 if(header?.alg!=='RS256'||typeof header?.kid!=='string'||!header.kid)return null
 const nowSec=Math.floor((deps.now?deps.now():Date.now())/1000)
 const issuer='https://securetoken.google.com/'+projectId
 if(payload?.iss!==issuer||payload?.aud!==projectId)return null
 if(typeof payload?.sub!=='string'||!payload.sub||payload.sub.length>128)return null
 if(typeof payload?.exp!=='number'||payload.exp<=nowSec-clockSkew)return null
 if(typeof payload?.iat!=='number'||payload.iat>nowSec+clockSkew)return null
 if(typeof payload?.auth_time!=='number'||payload.auth_time>nowSec+clockSkew)return null
 const keys=deps.jwks||await getFirebaseJwks(deps.fetchFn)
 const jwk=keys.find(k=>k?.kid===header.kid&&k?.kty==='RSA')
 if(!jwk)return null
 const cryptoKey=await crypto.subtle.importKey('jwk',{kty:'RSA',n:jwk.n,e:jwk.e,alg:'RS256',ext:true},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 const ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',cryptoKey,sig,utf.encode(parts[0]+'.'+parts[1]))
 if(!ok)return null
 return payload
}

// The Firebase Web API key is public client configuration, not an admin key.
const firebaseWebKey='AIzaSyCy0vsmWbLRusZXd1YwExsU54ZgxzByNDU'
async function firebaseAccountRequest(env,action,token,deps){
 const key=env.FIREBASE_WEB_API_KEY||(env.FIREBASE_PROJECT_ID==='odak-1bfed'?firebaseWebKey:'')
 if(!key)throw Error('firebase_not_configured')
 const send=deps.firebaseFetch||fetch
 return send('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+encodeURIComponent(key),{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),
  redirect:'error',signal:AbortSignal.timeout(8000)
 })
}
async function firebaseAccountStatus(env,token,claims,deps){
 try{
  const response=await firebaseAccountRequest(env,'lookup',token,deps)
  const body=await response.json()
  if(response.ok&&body.users?.some(user=>user.localId===claims.sub&&!user.disabled))return 'active'
  if(response.status===400&&body.error?.message==='USER_NOT_FOUND')return 'missing'
  if(response.status===400&&['INVALID_ID_TOKEN','TOKEN_EXPIRED','USER_DISABLED'].includes(body.error?.message))return 'denied'
 }catch{}
 return 'unknown'
}
async function removeAccount(env,id,origin,token,claims,deps){
 // Firebase is the authority on recent sign-in and account existence. Never
 // delete study data until Firebase has confirmed deletion or USER_NOT_FOUND.
 const now=Math.floor((deps.now?deps.now():Date.now())/1000)
 if(claims.exp<=now)return json({error:'invalid_token'},401)
 let removed=false
 if(now-claims.auth_time>300){
  const status=await firebaseAccountStatus(env,token,claims,deps)
  if(status==='missing')removed=true // retry cleanup with a still-signed token
  else if(status==='unknown')return json({error:'delete_unconfirmed'},503)
  else return json({error:'recent_login_required'},403)
 }
 if(!removed){
  try{
   const response=await firebaseAccountRequest(env,'delete',token,deps)
   if(response.ok)removed=true
   else{
    const reason=(await response.json()).error?.message
    if(response.status===400&&reason==='USER_NOT_FOUND')removed=true
    else if(response.status===400&&reason==='INVALID_ID_TOKEN'){
     const status=await firebaseAccountStatus(env,token,claims,deps)
     if(status==='missing')removed=true
     else if(status==='unknown')return json({error:'delete_unconfirmed'},503)
     else return json({error:'recent_login_required'},403)
    }else if(response.status===400&&['CREDENTIAL_TOO_OLD_LOGIN_AGAIN','TOKEN_EXPIRED'].includes(reason))return json({error:'recent_login_required'},403)
   }
  }catch{}
  if(!removed)return json({error:'delete_unconfirmed'},503)
 }
 // The identity is gone. Delete all revisions of this UID; a concurrent
 // update on another device must not leave its study record behind.
 for(let attempt=0;attempt<3;attempt++){
  try{
   await env.DB.prepare('DELETE FROM study WHERE id=?').bind(id).run()
   await notifyRevision(env,roomName(origin,id),0)
   return json({deleted:true})
  }catch{}
 }
 // A repeat with the same valid ID token can finish cleanup without identity.
 return json({error:'delete_cleanup_pending'},503)
}

async function readLimited(message){
 if(Number(message.headers.get('content-length'))>maxBody)throw new RangeError()
 const reader=message.body?.getReader()
 if(!reader)return null
 const decoder=new TextDecoder()
 let n=0,text=''
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  n+=value.length
  if(n>maxBody){await reader.cancel();throw new RangeError()}
  text+=decoder.decode(value,{stream:true})
 }
 return JSON.parse(text+decoder.decode())
}

async function readBinary(message){
 if(Number(message.headers.get('content-length'))>maxPacked)throw new RangeError()
 const reader=message.body?.getReader()
 if(!reader)return null
 const chunks=[];let length=0
 try{
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   length+=value.length
   if(length>maxPacked){await reader.cancel();throw new RangeError()}
   chunks.push(value)
  }
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return bytes
}
const realtimeProtocol='odak-sync-v1'
function roomFor(env,id){return env.REALTIME.get(env.REALTIME.idFromName(id))}
const roomName=(origin,id)=>origin+":"+id
async function roomEvent(room,path,payload){
 const response=await room.fetch('https://odak.internal/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
 if(!response.ok)throw Error('realtime_unavailable')
}
async function notifyRevision(env,id,revision){
 if(!env.REALTIME)return false
 // The committed D1 write is authoritative even if notification fails.
 // One event-driven retry; no additional D1 write or scheduled polling.
 for(let attempt=0;attempt<2;attempt++){
  try{await roomEvent(roomFor(env,id),'changed',{revision});return true}catch{}
 }
 return false
}
async function realtimeReady(env){
 if(!env.REALTIME)return false
 try{
  const response=await roomFor(env,'health-v1').fetch('https://odak.internal/health')
  return response.ok&&await response.text()===realtimeProtocol
 }catch{return false}
}
async function socketConnect(r,env,deps){
 const u=new URL(r.url)
 if(r.method!=='GET'||r.headers.get('upgrade')?.toLowerCase()!=='websocket')return json({},426)
 // A browser cannot set Authorization on a WebSocket. Use the offered
 // subprotocol only on this same-origin authenticated handshake, never in URLs.
 if(r.headers.get('origin')!==u.origin||u.search)return json({},403)
 const protocols=(r.headers.get('sec-websocket-protocol')||'').split(',').map(x=>x.trim())
 if(protocols.length!==2||protocols[0]!==realtimeProtocol||!protocols[1]||protocols[1].length>8192)return json({},403)
 if(!env.REALTIME||!env.FIREBASE_PROJECT_ID)return json({},503)
 let claims
 try{claims=await verifyFirebaseToken(protocols[1],env.FIREBASE_PROJECT_ID,deps)}catch{return json({},503)}
 const now=Math.floor((deps.now?deps.now():Date.now())/1000)
 if(!claims||claims.exp<=now)return json({},401)
 if(claims.email_verified!==true)return json({},403)
 const id=await sha256('firebase:'+claims.sub),db=env.DB
 if(claims.auth_time<await storageEpoch(db))return json({},401)
 try{await vaultReady(env)}catch{return json({},503)}
 const connection=crypto.randomUUID(),room=roomFor(env,roomName(u.origin,id))
 // Subscribe first. Reading the revision AFTER registration closes the gap
 // between the initial workspace read and the live connection, without
 // a client's second HTTP request.
 const response=await room.fetch('https://odak.internal/subscribe',{headers:{
  Upgrade:'websocket','Sec-WebSocket-Protocol':realtimeProtocol,
  'X-Odak-Connection':connection,'X-Odak-Expires':String(claims.exp)
 }})
 if(response.status!==101)return json({},response.status===429?429:503)
 try{
  const row=await db.prepare('SELECT revision FROM study WHERE id=?').bind(id).first()
  await roomEvent(room,'initial',{id:connection,revision:row?.revision??0})
 }catch{
  try{response.webSocket?.close(1011,'initial sync failed')}catch{}
  return json({},503)
 }
 return response
}
async function apiHandler(r,env,deps={}){
 const u=new URL(r.url)
 if(u.pathname==='/api/live')return socketConnect(r,env,deps)
 if(u.pathname==='/api/health'&&r.method==='GET'){
  const resetAt=await storageEpoch(env.DB)
  try{await vaultReady(env)}catch{return json({ready:false,error:'storage_unavailable'},503)}
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'8.6.5',transport:'binary-v1',sync:'event-v1',realtime:await realtimeReady(env)?'websocket-v1':false,offline:'trusted-v2',storage:storageFormat,encryption:'aes-gcm-v1',recovery:false,rateLimit:false,accountDelete:'server-v1',resetAt,transfer:false,firebaseAuth:Boolean(env.FIREBASE_PROJECT_ID)})
 }
 if(u.pathname!=='/api/cloud')return json({},404)
 if(r.method!=='POST')return json({},405)
 const origin=r.headers.get('origin')
 const mime=r.headers.get('content-type'),binary=mime==='application/octet-stream'
 if((origin&&origin!==u.origin)||
   (!binary&&mime!=='application/json')||
   (r.headers.has('sec-fetch-site')&&r.headers.get('sec-fetch-site')!=='same-origin'))return json({},403)

 const authHeader=r.headers.get('authorization')||''
 if(!authHeader.startsWith('Bearer '))return json({},403)
 if(!env.FIREBASE_PROJECT_ID)return json({error:'firebase_not_configured'},503)
 const token=authHeader.slice(7).trim()
 let firebaseClaims
 try{firebaseClaims=await verifyFirebaseToken(token,env.FIREBASE_PROJECT_ID,deps)}
 catch{return json({error:'auth_unavailable'},503)}
 if(!firebaseClaims)return json({error:'invalid_token'},401)
 if(firebaseClaims.email_verified!==true)return json({error:'email_not_verified'},403)
 const id=await sha256('firebase:'+firebaseClaims.sub)
 const db=env.DB,resetAt=await storageEpoch(db)
 if(firebaseClaims.auth_time<resetAt)return json({error:'reauth_required'},401)
 try{await vaultReady(env)}catch{return json({error:'storage_unavailable'},503)}
 let b
 try{
  if(binary){
   const format=r.headers.get('x-odak-format'),rev=r.headers.get('x-odak-revision')||''
   if(format!==storageFormat)return json({error:'update_required'},426)
   if(!/^(0|[1-9]\d*)$/.test(rev)||!Number.isSafeInteger(Number(rev)))return json({},400)
   b={format,action:'save',revision:Number(rev),content:await readBinary(r)}
  }else b=await readLimited(r)
 }catch(e){return json({},e instanceof RangeError?413:400)}
 if(!b)return json({},400)

 if(b.action==='key'||b.action==='transfer'||b.action==='recovery')return json({error:'legacy_storage'},410)
 if(b.format!==storageFormat||(!binary&&b.action==='save')||(b.action==='read'&&r.headers.get('accept')!=='application/octet-stream'))return json({error:'update_required'},426)
 if(b.action==='read'){
  const row=await db.prepare('SELECT revision,content FROM study WHERE id=?').bind(id).first()
  if(!row)return json({},404)
  try{
   const opened=await unseal(env,id,row.revision,row.content)
   if(opened.legacy)await migrateRow(env,id,row,opened.content)
   return packedResponse(opened.content,row.revision)
  }catch(e){return vaultError(e)}
 }
 if(!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>=Number.MAX_SAFE_INTEGER)return json({},400)
 if(b.action==='remove'){
  const operation=removeAccount(env,id,u.origin,token,firebaseClaims,deps)
  // Let a confirmed deletion finish even if the tab navigates or closes.
  deps.ctx?.waitUntil(operation.then(()=>{},()=>{}))
  return operation
 }
 if(b.action!=='save')return json({},400)
 const content=validatePacked(b.content)
 if(!content)return json({},400)
 if(b.revision===0){
  // A previously issued token must not create a new row for a deleted account.
  const status=await firebaseAccountStatus(env,token,firebaseClaims,deps)
  if(status!=='active')return status==='unknown'?json({error:'auth_unavailable'},503):json({error:'invalid_token'},401)
 }
 try{
  const result=await saveVault(env,id,b.revision,content)
  if(!result.meta.changes)return json({},409)
  const nextRevision=b.revision+1
  const live=await notifyRevision(env,roomName(u.origin,id),nextRevision)
  return json({revision:nextRevision,...(env.REALTIME?{live}:{})})
 }catch(e){return vaultError(e)}
}

const firebaseHelpers = new Set(['handler','handler.js','iframe','iframe.js','experiments.js','links','links.js'])
async function firebaseHelper(request,send=fetch){
 const url=new URL(request.url)
 if(!firebaseHelpers.has(url.pathname.slice('/__/auth/'.length)))return new Response(null,{status:404})
 const method=request.method
 if(!['GET','HEAD','POST'].includes(method))return new Response(null,{status:405})
 const headers=new Headers()
 if(method==='POST'&&request.headers.has('Content-Type'))headers.set('Content-Type',request.headers.get('Content-Type'))
 const upstream=await send('https://odak-1bfed.firebaseapp.com'+url.pathname+url.search,{
  method,headers,body:method==='POST'?request.body:null,redirect:'manual'
 })
 const response=new Response(upstream.body,upstream)
 response.headers.delete('Set-Cookie')
 response.headers.set('Cache-Control','private, no-store')
 response.headers.set('Referrer-Policy','no-referrer')
 return response
}

export default {
 async fetch(request,env,ctx){
  try{
   if(new URL(request.url).pathname.startsWith('/__/auth/'))return await firebaseHelper(request)
   if(new URL(request.url).pathname.startsWith('/api/'))return await apiHandler(request,env,{ctx})
   return await env.ASSETS.fetch(request)
  }catch{return json({},503)}
 }
}
