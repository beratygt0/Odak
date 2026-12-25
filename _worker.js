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
  redirect:'manual',signal:AbortSignal.timeout(8000)
 })
}
async function firebaseAccountStatus(env,token,claims,deps){
 try{
  const response=await firebaseAccountRequest(env,'lookup',token,deps)
  if(response.status>=300&&response.status<400)return 'unknown'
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
   await purgeAccountGroups(env,id)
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
const groupsProtocol='odak-groups-v1'
const groupCapacities=new Set([8,16,24,32,48,64])
const groupCategories=new Set(['genel','tyt','ayt','sayisal','esit','sozel','dil','arkadas','diger'])
const groupsSchemaCache=new WeakMap()
const groupMeter={reads:0,writes:0}
function noteGroupMeta(result){
 const meta=result?.meta||{}
 groupMeter.reads+=Number(meta.rows_read||0)
 groupMeter.writes+=Number(meta.rows_written||meta.changes||0)
 return result
}
async function groupsSchema(db){
 let promise=groupsSchemaCache.get(db)
 if(!promise){
  promise=(async()=>{
   let v1,v2
   try{v1=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v1'").first()}catch{}
   if(!v1)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS groups_schema_meta (epoch TEXT PRIMARY KEY, applied_at INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS group_profiles (account_id TEXT PRIMARY KEY, profile_id TEXT NOT NULL UNIQUE, nickname TEXT NOT NULL DEFAULT \'\', avatar_key TEXT NOT NULL DEFAULT \'default\', share_live INTEGER NOT NULL DEFAULT 0, share_lesson INTEGER NOT NULL DEFAULT 0, share_profile INTEGER NOT NULL DEFAULT 0, share_subjects INTEGER NOT NULL DEFAULT 0, share_rank INTEGER NOT NULL DEFAULT 0, share_goal INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT \'\', icon_key TEXT NOT NULL DEFAULT \'default\', category TEXT NOT NULL DEFAULT \'genel\', visibility TEXT NOT NULL, join_mode TEXT NOT NULL, capacity INTEGER NOT NULL, member_count INTEGER NOT NULL, founder_account_id TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS group_members (group_id TEXT NOT NULL, account_id TEXT NOT NULL, member_id TEXT NOT NULL UNIQUE, role TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY (group_id, account_id)) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS group_members_account ON group_members(account_id)'),
    db.prepare('CREATE TABLE IF NOT EXISTS group_blocks (blocker_account_id TEXT NOT NULL, blocked_account_id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (blocker_account_id, blocked_account_id)) WITHOUT ROWID'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v1',unixepoch())")
   ])
   try{v2=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v2'").first()}catch{}
   if(!v2)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS group_join_requests (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, account_id TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE (group_id, account_id)) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS group_idempotency (account_id TEXT NOT NULL, idem_key TEXT NOT NULL, action TEXT NOT NULL, response TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (account_id, idem_key)) WITHOUT ROWID'),
    db.prepare("CREATE TRIGGER IF NOT EXISTS groups_capacity_allowed BEFORE INSERT ON groups WHEN NEW.capacity NOT IN (8,16,24,32,48,64) BEGIN SELECT RAISE(ABORT,'bad_capacity'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS groups_capacity_update BEFORE UPDATE OF capacity ON groups WHEN NEW.capacity NOT IN (8,16,24,32,48,64) OR NEW.capacity < NEW.member_count BEGIN SELECT RAISE(ABORT,'bad_capacity'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS group_members_account_limit BEFORE INSERT ON group_members WHEN (SELECT COUNT(*) FROM group_members WHERE account_id=NEW.account_id) >= 3 BEGIN SELECT RAISE(ABORT,'group_limit'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS group_members_capacity BEFORE INSERT ON group_members WHEN (SELECT member_count FROM groups WHERE id=NEW.group_id) >= (SELECT capacity FROM groups WHERE id=NEW.group_id) BEGIN SELECT RAISE(ABORT,'group_full'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS group_members_count_insert AFTER INSERT ON group_members BEGIN UPDATE groups SET member_count=(SELECT COUNT(*) FROM group_members WHERE group_id=NEW.group_id), updated=NEW.joined WHERE id=NEW.group_id; END"),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v2',unixepoch())")
   ])
   let v3
   try{v3=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v3'").first()}catch{}
   if(!v3)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS group_invites (group_id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, created INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS group_invite_attempts (account_id TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS groups_public_created ON groups(visibility, created)'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v3',unixepoch())")
   ])
   let v4
   try{v4=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v4'").first()}catch{}
   if(!v4)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS social_timer_sessions (session_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, timer_run TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER, paused_ms INTEGER NOT NULL DEFAULT 0, pause_started INTEGER, status TEXT NOT NULL, lesson INTEGER, verified INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, UNIQUE (account_id, timer_run)) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS social_daily (account_id TEXT NOT NULL, day TEXT NOT NULL, ms INTEGER NOT NULL, subjects TEXT NOT NULL DEFAULT \'{}\', PRIMARY KEY (account_id, day)) WITHOUT ROWID'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v4',unixepoch())")
   ])
   let v5
   try{v5=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v5'").first()}catch{}
   if(!v5)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS group_goals (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, week_start TEXT NOT NULL, target_ms INTEGER NOT NULL, started_at INTEGER NOT NULL, progress_ms INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, created_by TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS group_goals_group_week ON group_goals(group_id, week_start, status)'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v5',unixepoch())")
   ])
   let v6
   try{v6=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v6'").first()}catch{}
   if(!v6)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS group_achievements (group_id TEXT NOT NULL, achievement_key TEXT NOT NULL, earned_at INTEGER NOT NULL, week_start TEXT NOT NULL, PRIMARY KEY (group_id, achievement_key)) WITHOUT ROWID'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v6',unixepoch())")
   ])
   let v7
   try{v7=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v7'").first()}catch{}
   if(!v7)await db.batch([
    db.prepare("CREATE TRIGGER IF NOT EXISTS groups_capacity_update BEFORE UPDATE OF capacity ON groups WHEN NEW.capacity NOT IN (8,16,24,32,48,64) OR NEW.capacity < NEW.member_count BEGIN SELECT RAISE(ABORT,'bad_capacity'); END"),
    db.prepare('CREATE TABLE IF NOT EXISTS group_founder_transfers (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, from_account_id TEXT NOT NULL, to_account_id TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS group_founder_transfers_group ON group_founder_transfers(group_id, status)'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v7',unixepoch())")
   ])
   let v8
   try{v8=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v8'").first()}catch{}
   if(!v8)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS group_announcements (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, body TEXT NOT NULL, created_by TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS group_announcements_group ON group_announcements(group_id, created)'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v8',unixepoch())")
   ])
   let v9
   try{v9=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v9'").first()}catch{}
   if(!v9)await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS group_reports (id TEXT PRIMARY KEY, reporter_account_id TEXT NOT NULL, target_kind TEXT NOT NULL, target_id TEXT NOT NULL, group_id TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS group_reports_status ON group_reports(status, created)'),
    db.prepare('CREATE TABLE IF NOT EXISTS group_report_attempts (account_id TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v9',unixepoch())")
   ])
   let v10
   try{v10=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v10'").first()}catch{}
   if(!v10)await db.batch([
    db.prepare('DROP TRIGGER IF EXISTS groups_capacity_allowed'),
    db.prepare('DROP TRIGGER IF EXISTS groups_capacity_update'),
    db.prepare('DROP TRIGGER IF EXISTS group_members_account_limit'),
    db.prepare('DROP TRIGGER IF EXISTS group_members_capacity'),
    db.prepare("ALTER TABLE group_members ADD COLUMN nickname TEXT NOT NULL DEFAULT ''"),
    db.prepare("ALTER TABLE group_join_requests ADD COLUMN nickname TEXT NOT NULL DEFAULT ''"),
    db.prepare("UPDATE group_members SET nickname=COALESCE((SELECT nickname FROM group_profiles WHERE group_profiles.account_id=group_members.account_id),'') WHERE nickname=''"),
    db.prepare('CREATE INDEX IF NOT EXISTS groups_member_count ON groups(member_count, id)'),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v10',unixepoch())")
   ])
   let v11
   try{v11=await db.prepare("SELECT applied_at FROM groups_schema_meta WHERE epoch='groups-v11'").first()}catch{}
   if(!v11)await db.batch([
    db.prepare("CREATE TRIGGER IF NOT EXISTS group_members_account_limit BEFORE INSERT ON group_members WHEN (SELECT COUNT(*) FROM group_members WHERE account_id=NEW.account_id) >= 3 BEGIN SELECT RAISE(ABORT,'group_limit'); END"),
    db.prepare("INSERT OR IGNORE INTO groups_schema_meta(epoch,applied_at) VALUES('groups-v11',unixepoch())")
   ])
  })()
  groupsSchemaCache.set(db,promise)
  promise.catch(()=>{if(groupsSchemaCache.get(db)===promise)groupsSchemaCache.delete(db)})
 }
 return promise
}
const inviteAttemptLimit=8,inviteWindowSec=900
function publicGroupMeta(row){
 return {id:row.id,name:row.name,description:row.description,iconKey:row.icon_key,category:row.category,visibility:row.visibility,joinMode:row.join_mode,capacity:row.capacity,memberCount:row.member_count}
}
function newInviteCode(){
 const bytes=crypto.getRandomValues(new Uint8Array(18))
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
function likeSafe(value){return value.replace(/[\\%_]/g,'\\$&')}
async function noteInviteAttempt(db,accountId,now){
 const row=(await groupRows(db,'SELECT window_start,attempts FROM group_invite_attempts WHERE account_id=?',[accountId]))[0]
 if(!row||now-row.window_start>=inviteWindowSec){
  await db.prepare('INSERT OR REPLACE INTO group_invite_attempts(account_id,window_start,attempts) VALUES(?,?,1)').bind(accountId,now).run()
  return 1
 }
 const attempts=row.attempts+1
 await db.prepare('UPDATE group_invite_attempts SET attempts=? WHERE account_id=?').bind(attempts,accountId).run()
 return attempts
}
async function inviteLimited(db,accountId,now){
 const row=(await groupRows(db,'SELECT window_start,attempts FROM group_invite_attempts WHERE account_id=?',[accountId]))[0]
 return !!(row&&now-row.window_start<inviteWindowSec&&row.attempts>=inviteAttemptLimit)
}
function staffRole(role){return role==='founder'||role==='admin'}
const reportAttemptLimit=8,reportWindowSec=900,reportRetainSec=90*86400
function isGroupReviewer(env,accountId){
 return String(env.ODAK_GROUP_REVIEWERS||'').split(',').map(value=>value.trim()).filter(Boolean).includes(accountId)
}
function cleanReportReason(value){
 if(typeof value!=='string')return null
 const text=value.replace(/[\u0000-\u001F\u007F]/g,'').trim()
 if(!text||text.length>160)return null
 return text
}
async function purgeExpiredReports(db){
 const cutoff=Math.floor(Date.now()/1000)-reportRetainSec
 noteGroupMeta(await db.prepare('DELETE FROM group_reports WHERE created<?').bind(cutoff).run())
}
async function reportLimited(db,accountId,now){
 const row=(await groupRows(db,'SELECT window_start,attempts FROM group_report_attempts WHERE account_id=?',[accountId]))[0]
 if(!row||now-row.window_start>=reportWindowSec){
  await db.prepare('INSERT OR REPLACE INTO group_report_attempts(account_id,window_start,attempts) VALUES(?,?,1)').bind(accountId,now).run()
  return false
 }
 if(row.attempts>=reportAttemptLimit)return true
 await db.prepare('UPDATE group_report_attempts SET attempts=? WHERE account_id=?').bind(row.attempts+1,accountId).run()
 return false
}
function cleanAnnouncement(value){
 if(typeof value!=='string')return null
 const text=value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim()
 if(!text||text.length>280)return null
 return text
}
async function kickMemberRoom(env,groupId,memberId){
 if(!env.GROUPS||!memberId)return
 try{await groupRoomFor(env,groupId).fetch('https://odak.internal/kick',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({member:memberId})})}catch{}
}
async function closeGroup(env,db,groupId){
 const members=await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=?',[groupId])
 for(const row of members)await kickMemberRoom(env,groupId,row.member_id)
 await db.batch([
  db.prepare('DELETE FROM group_members WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM group_invites WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM group_join_requests WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM group_goals WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM group_achievements WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM group_founder_transfers WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM group_announcements WHERE group_id=?').bind(groupId),
  db.prepare('DELETE FROM groups WHERE id=?').bind(groupId)
 ])
}
async function applyFounderTransfer(db,groupId,fromAccountId,toAccountId,now){
 const target=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[groupId,toAccountId]))[0]
 if(!target)return false
 await db.batch([
  db.prepare("UPDATE group_members SET role='member' WHERE group_id=? AND account_id=? AND role='founder'").bind(groupId,fromAccountId),
  db.prepare("UPDATE group_members SET role='founder' WHERE group_id=? AND account_id=?").bind(groupId,toAccountId),
  db.prepare('UPDATE groups SET founder_account_id=?,updated=? WHERE id=?').bind(toAccountId,now,groupId),
  db.prepare("UPDATE group_founder_transfers SET status='accepted',updated=? WHERE group_id=? AND status='pending'").bind(now,groupId)
 ])
 return true
}
async function purgeAccountGroups(env,accountId){
 const db=env.DB
 await groupsSchema(db)
 const now=Math.floor(Date.now()/1000)
 const memberships=await groupRows(db,'SELECT group_id,role,member_id FROM group_members WHERE account_id=?',[accountId])
 for(const membership of memberships){
  if(membership.role==='founder'){
   const pending=(await groupRows(db,"SELECT to_account_id FROM group_founder_transfers WHERE group_id=? AND status='pending'",[membership.group_id]))[0]
   const transferred=pending?await applyFounderTransfer(db,membership.group_id,accountId,pending.to_account_id,now):false
   if(transferred){
    noteGroupMeta(await db.prepare('DELETE FROM group_members WHERE group_id=? AND account_id=?').bind(membership.group_id,accountId).run())
    noteGroupMeta(await db.prepare('UPDATE groups SET member_count=(SELECT COUNT(*) FROM group_members WHERE group_id=?),updated=? WHERE id=?').bind(membership.group_id,now,membership.group_id).run())
    await kickMemberRoom(env,membership.group_id,membership.member_id)
   }else await closeGroup(env,db,membership.group_id)
  }else{
   noteGroupMeta(await db.prepare('DELETE FROM group_members WHERE group_id=? AND account_id=?').bind(membership.group_id,accountId).run())
   noteGroupMeta(await db.prepare('UPDATE groups SET member_count=(SELECT COUNT(*) FROM group_members WHERE group_id=?),updated=? WHERE id=?').bind(membership.group_id,now,membership.group_id).run())
   await kickMemberRoom(env,membership.group_id,membership.member_id)
  }
 }
 await db.batch([
  db.prepare('DELETE FROM group_join_requests WHERE account_id=?').bind(accountId),
  db.prepare('DELETE FROM group_blocks WHERE blocker_account_id=? OR blocked_account_id=?').bind(accountId,accountId),
  db.prepare('DELETE FROM group_invite_attempts WHERE account_id=?').bind(accountId),
  db.prepare('DELETE FROM group_idempotency WHERE account_id=?').bind(accountId),
  db.prepare('DELETE FROM social_timer_sessions WHERE account_id=?').bind(accountId),
  db.prepare('DELETE FROM social_daily WHERE account_id=?').bind(accountId),
  db.prepare('DELETE FROM group_profiles WHERE account_id=?').bind(accountId),
  db.prepare('DELETE FROM group_reports WHERE reporter_account_id=?').bind(accountId),
  db.prepare('DELETE FROM group_report_attempts WHERE account_id=?').bind(accountId),
  db.prepare("UPDATE group_founder_transfers SET status='cancelled',updated=? WHERE (from_account_id=? OR to_account_id=?) AND status='pending'").bind(now,accountId,accountId)
 ])
}
function publicProfile(row){
 return {profileId:row.profile_id,nickname:row.nickname,avatarKey:row.avatar_key,share:{live:!!row.share_live,lesson:!!row.share_lesson,profile:!!row.share_profile,subjects:!!row.share_subjects,rank:!!row.share_rank,goal:!!row.share_goal}}
}
function publicMember(row,blocked,viewerAccountId){
 if(blocked)return {memberId:row.member_id,blocked:true}
 const nickname=row.member_nickname||row.nickname||''
 return {memberId:row.member_id,profileId:row.profile_id,nickname,avatarKey:row.avatar_key||'default',profileShared:true,role:row.role,status:'idle',live:{sharing:true},todayMs:row.today_ms||0,weekMs:row.week_ms||0,monthMs:row.month_ms||0}
}
const groupLiveTtlMs=90000
function applyLivePresence(snapshot,rows,presence,viewerAccountId,now=Date.now()){
 if(!snapshot?.members)return snapshot
 const byMember=new Map((rows||[]).map(row=>[row.member_id,row]))
 snapshot.members=snapshot.members.map(member=>{
  if(member.blocked)return member
  const row=byMember.get(member.memberId)
  const self=row?.account_id===viewerAccountId
  const liveRow=presence?.[member.memberId]
  let status='idle',live=null
  if(!liveRow||liveRow.status==='idle')status='idle'
  else if(now-liveRow.updatedAt>groupLiveTtlMs)status='stale'
  else status=liveRow.status==='break'?'break':'studying'
  if(liveRow&&status!=='idle')live={start:liveRow.start||0,elapsed:Number.isSafeInteger(liveRow.elapsed)?liveRow.elapsed:0,seen:now,updatedAt:liveRow.updatedAt,lesson:liveRow.lesson??null}
  return {...member,status,live}
 })
 return snapshot
}
async function groupLiveRows(db,groupId){
 return groupRows(db,'SELECT m.member_id,m.account_id,m.nickname AS member_nickname FROM group_members m WHERE m.group_id=?',[groupId])
}
async function readRoomPresence(env,groupId){
 if(!env.GROUPS)return {}
 try{
  const response=await groupRoomFor(env,groupId).fetch('https://odak.internal/live')
  if(!response.ok)return {}
  const data=await response.json()
  return data?.presence&&typeof data.presence==='object'?data.presence:{}
 }catch{return {}}
}
async function groupStudyingCount(env,groupId){
 const presence=await readRoomPresence(env,groupId),now=Date.now()
 return Object.values(presence).filter(row=>row?.status==='studying'&&now-(row.updatedAt||0)<=groupLiveTtlMs).length
}
async function publishPresence(env,accountId,body){
 const status=body.status==='break'||body.status==='idle'||body.status==='studying'?body.status:null
 const eventId=typeof body.eventId==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(body.eventId)?body.eventId:null
 const start=Number.isSafeInteger(body.start)?body.start:0
 const elapsed=Number.isSafeInteger(body.elapsed)&&body.elapsed>=0?body.elapsed:0
 const lesson=Number.isSafeInteger(body.lesson)?body.lesson:null
 if(!status||!eventId)return json({},400)
 const profile=await ensureProfile(env.DB,accountId)
 const groups=await groupRows(env.DB,'SELECT group_id,member_id FROM group_members WHERE account_id=?',[accountId])
 const updatedAt=Date.now()
 for(const row of groups){
  if(!env.GROUPS)continue
  const room=groupRoomFor(env,row.group_id)
  const wrote=await room.fetch('https://odak.internal/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({member:row.member_id,status,start,elapsed,lesson,updatedAt,eventId})})
  if(!wrote.ok)return json({error:'presence_unavailable'},503)
  const members=await groupRows(env.DB,'SELECT account_id,member_id FROM group_members WHERE group_id=?',[row.group_id])
  const presence=await readRoomPresence(env,row.group_id)
  for(const viewer of members){
   const snapshot=await groupSnapshot(env.DB,viewer.account_id,row.group_id)
   if(!snapshot)continue
   applyLivePresence(snapshot,await groupLiveRows(env.DB,row.group_id),presence,viewer.account_id,updatedAt)
   const target=snapshot.members.find(m=>m.memberId===row.member_id)
   try{await room.fetch('https://odak.internal/deliver',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({member:viewer.member_id,payload:{type:'presence',groupId:row.group_id,member:target,serverTime:updatedAt}})})}catch{}
  }
 }
 return json({ok:true,serverTime:updatedAt,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
}
async function refreshSharedPresence(env,accountId){
 const profile=await ensureProfile(env.DB,accountId)
 const groups=await groupRows(env.DB,'SELECT group_id,member_id FROM group_members WHERE account_id=?',[accountId])
 const updatedAt=Date.now()
 for(const row of groups){
  if(!env.GROUPS)continue
  const room=groupRoomFor(env,row.group_id)
  const members=await groupRows(env.DB,'SELECT account_id,member_id FROM group_members WHERE group_id=?',[row.group_id])
  const presence=await readRoomPresence(env,row.group_id)
  for(const viewer of members){
   const snapshot=await groupSnapshot(env.DB,viewer.account_id,row.group_id)
   if(!snapshot)continue
   applyLivePresence(snapshot,await groupLiveRows(env.DB,row.group_id),presence,viewer.account_id,updatedAt)
   const target=snapshot.members.find(m=>m.memberId===row.member_id)
   try{await room.fetch('https://odak.internal/deliver',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({member:viewer.member_id,payload:{type:'presence',groupId:row.group_id,member:target,serverTime:updatedAt}})})}catch{}
  }
 }
}
function cleanNickname(value){
 if(value==null||value==='')return ''
 if(typeof value!=='string')return null
 const nickname=value.trim()
 if(nickname.length>24||/@/.test(nickname)||/firebase:/i.test(nickname))return null
 return nickname
}
function cleanAvatarKey(value){
 if(value==null||value==='')return 'default'
 return typeof value==='string'&&/^[a-z0-9-]{1,24}$/.test(value)?value:null
}
function sharedProfileView(row,self){
 const share={live:!!row.share_live,lesson:!!row.share_lesson,profile:!!row.share_profile,subjects:!!row.share_subjects,rank:!!row.share_rank,goal:!!row.share_goal}
 const out={nickname:row.member_nickname||row.nickname||'',avatarKey:row.avatar_key||'default',profileShared:true,profileId:row.profile_id}
 if(self)out.share={live:true,lesson:true,profile:true,subjects:true,rank:true,goal:true}
 out.stats={today:null,week:null,month:null,last7:null}
 out.subjects=null
 return out
}
const istanbulDay=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms))
function istanbulMidnightAfter(ms){
 const day=istanbulDay(ms)
 let lo=ms,hi=ms+36*3600000
 while(hi-lo>500){
  const mid=Math.floor((lo+hi)/2)
  if(istanbulDay(mid)===day)lo=mid
  else hi=mid
 }
 return hi
}
function periodRange(period,now=Date.now()){
 const today=istanbulDay(now)
 if(period==='month')return {start:today.slice(0,8)+'01',end:today}
 if(period==='week'){
  const utc=Date.parse(today+'T12:00:00+03:00')
  const weekday=new Date(utc).getUTCDay()
  const mondayOffset=weekday===0?6:weekday-1
  const monday=istanbulDay(utc-mondayOffset*86400000)
  return {start:monday,end:today}
 }
 return {start:today,end:today}
}
function last7Days(now=Date.now()){
 const days=[]
 for(let i=6;i>=0;i--)days.push(istanbulDay(now-i*86400000))
 return days
}
async function readDaily(db,accountId){
 return groupRows(db,'SELECT day,ms,subjects FROM social_daily WHERE account_id=?',[accountId])
}
function sumDays(rows,start,end,joinedDay){
 let ms=0
 const subjects={}
 for(const row of rows){
  if(row.day<start||row.day>end)continue
  if(joinedDay&&row.day<joinedDay)continue
  ms+=row.ms
  try{
   const parsed=JSON.parse(row.subjects||'{}')
   for(const [k,v] of Object.entries(parsed))subjects[k]=(subjects[k]||0)+Number(v||0)
  }catch{}
 }
 return {ms,subjects}
}
async function addVerifiedDaily(db,accountId,start,end,lesson){
 let t=start
 while(t<end){
  const day=istanbulDay(t)
  const sliceEnd=Math.min(end,istanbulMidnightAfter(t))
  const ms=Math.max(0,sliceEnd-t)
  if(ms){
   const current=(await groupRows(db,'SELECT ms,subjects FROM social_daily WHERE account_id=? AND day=?',[accountId,day]))[0]
   const subjects=(()=>{try{return JSON.parse(current?.subjects||'{}')}catch{return {}}})()
   if(Number.isSafeInteger(lesson))subjects[lesson]=(subjects[lesson]||0)+ms
   noteGroupMeta(await db.prepare('INSERT INTO social_daily(account_id,day,ms,subjects) VALUES(?,?,?,?) ON CONFLICT(account_id,day) DO UPDATE SET ms=social_daily.ms+excluded.ms, subjects=?').bind(accountId,day,ms,JSON.stringify(subjects),JSON.stringify(subjects)).run())
  }
  t=sliceEnd
 }
}
function weekBounds(now=Date.now()){
 const start=periodRange('week',now).start
 const sunday=istanbulDay(Date.parse(start+'T12:00:00+03:00')+6*86400000)
 return {start,end:sunday}
}
async function goalProgress(db,groupId,goal){
 const week=weekBounds()
  const members=await groupRows(db,'SELECT m.account_id,m.joined FROM group_members m WHERE m.group_id=?',[groupId])
 let ms=0,contributors=0
 const startDay=istanbulDay(goal.started_at)
 for(const member of members){
  const from=[week.start,istanbulDay(member.joined*1000),startDay].sort().at(-1)
  const totals=sumDays(await readDaily(db,member.account_id),from,week.end)
  if(totals.ms){ms+=totals.ms;contributors++}
 }
 return {ms,contributors}
}
const groupAchievementMeta={
 first_step:{key:'first_step',name:'İlk Adım'},
 together:{key:'together',name:'Birlikte Başardık'},
 steady:{key:'steady',name:'Düzenli Takım'},
 team_spirit:{key:'team_spirit',name:'Takım Ruhu'}
}
async function awardGroupAchievements(db,groupId,weekStart,contributors){
 const done=await groupRows(db,"SELECT DISTINCT week_start FROM group_goals WHERE group_id=? AND status='done'",[groupId])
 const weeks=done.length
 const now=Math.floor(Date.now()/1000)
 const grant=async key=>{
  noteGroupMeta(await db.prepare('INSERT OR IGNORE INTO group_achievements(group_id,achievement_key,earned_at,week_start) VALUES(?,?,?,?)').bind(groupId,key,now,weekStart).run())
 }
 if(weeks>=1)await grant('first_step')
 if(weeks>=2)await grant('together')
 if(weeks>=3)await grant('steady')
 if(contributors>1)await grant('team_spirit')
}
async function listGroupAchievements(db,groupId){
 const rows=await groupRows(db,'SELECT achievement_key,earned_at,week_start FROM group_achievements WHERE group_id=? ORDER BY earned_at,achievement_key',[groupId])
 return rows.map(row=>({key:row.achievement_key,name:groupAchievementMeta[row.achievement_key]?.name||row.achievement_key,earnedAt:row.earned_at,weekStart:row.week_start}))
}
async function currentGoal(db,groupId){
 const week=weekBounds()
 const active=(await groupRows(db,"SELECT id,group_id,week_start,target_ms,started_at,progress_ms,status FROM group_goals WHERE group_id=? AND status='active' ORDER BY started_at DESC",[groupId]))[0]
 if(active&&active.week_start!==week.start){
  const frozen=await goalProgress(db,groupId,active)
  const finished=frozen.ms>=active.target_ms
  noteGroupMeta(await db.prepare("UPDATE group_goals SET status=?,progress_ms=?,updated=? WHERE id=?").bind(finished?'done':'archived',frozen.ms,Math.floor(Date.now()/1000),active.id).run())
  if(finished)await awardGroupAchievements(db,groupId,active.week_start,frozen.contributors)
  return null
 }
 if(!active){
  const done=(await groupRows(db,"SELECT id,group_id,week_start,target_ms,started_at,progress_ms,status FROM group_goals WHERE group_id=? AND week_start=? AND status='done' ORDER BY updated DESC",[groupId,week.start]))[0]
  return done?{...done,progressMs:done.progress_ms,contributors:0,celebrate:true}:null
 }
 const live=await goalProgress(db,groupId,active)
 if(live.ms>=active.target_ms&&active.status==='active'){
  noteGroupMeta(await db.prepare("UPDATE group_goals SET status='done',progress_ms=?,updated=? WHERE id=?").bind(live.ms,Math.floor(Date.now()/1000),active.id).run())
  await awardGroupAchievements(db,groupId,active.week_start,live.contributors)
  return {...active,status:'done',progressMs:live.ms,contributors:live.contributors,celebrate:true}
 }
 return {...active,progressMs:live.ms,contributors:live.contributors,celebrate:false}
}
async function profileStats(db,accountId,joined){
 const rows=await readDaily(db,accountId)
 const joinedDay=joined?istanbulDay(joined*1000):null
 const today=sumDays(rows,...Object.values(periodRange('day')),joinedDay)
 const week=sumDays(rows,...Object.values(periodRange('week')),joinedDay)
 const month=sumDays(rows,...Object.values(periodRange('month')),joinedDay)
 const last7=last7Days().map(day=>({day,ms:sumDays(rows,day,day,joinedDay).ms}))
 return {today:today.ms,week:week.ms,month:month.ms,last7,subjects:month.subjects}
}
async function groupRows(db,sql,binds){
 const result=await db.prepare(sql).bind(...binds).all()
 noteGroupMeta(result)
 return result.results||[]
}
async function ensureProfile(db,accountId){
 let row=(await groupRows(db,'SELECT account_id,profile_id,nickname,avatar_key,share_live,share_lesson,share_profile,share_subjects,share_rank,share_goal FROM group_profiles WHERE account_id=?',[accountId]))[0]
 if(row?.profile_id)return row
 const now=Math.floor(Date.now()/1000),profileId=crypto.randomUUID()
 noteGroupMeta(await db.prepare('INSERT OR IGNORE INTO group_profiles(account_id,profile_id,created,updated) VALUES(?,?,?,?)').bind(accountId,profileId,now,now).run())
 return (await groupRows(db,'SELECT account_id,profile_id,nickname,avatar_key,share_live,share_lesson,share_profile,share_subjects,share_rank,share_goal FROM group_profiles WHERE account_id=?',[accountId]))[0]
}
async function groupsAuth(r,env,deps){
 const u=new URL(r.url),origin=r.headers.get('origin')
 if((origin&&origin!==u.origin)||(r.headers.has('sec-fetch-site')&&r.headers.get('sec-fetch-site')!=='same-origin'))return {error:json({},403)}
 const authHeader=r.headers.get('authorization')||''
 if(!authHeader.startsWith('Bearer '))return {error:json({},403)}
 if(!env.FIREBASE_PROJECT_ID)return {error:json({error:'firebase_not_configured'},503)}
 let claims
 try{claims=await verifyFirebaseToken(authHeader.slice(7).trim(),env.FIREBASE_PROJECT_ID,deps)}
 catch{return {error:json({error:'auth_unavailable'},503)}}
 if(!claims)return {error:json({error:'invalid_token'},401)}
 if(claims.email_verified!==true)return {error:json({error:'email_not_verified'},403)}
 const now=Math.floor((deps.now?deps.now():Date.now())/1000)
 if(claims.exp<=now)return {error:json({error:'invalid_token'},401)}
 const accountId=await sha256('firebase:'+claims.sub)
 if(claims.auth_time<await storageEpoch(env.DB))return {error:json({error:'reauth_required'},401)}
 try{await vaultReady(env)}catch{return {error:json({error:'storage_unavailable'},503)}}
 await groupsSchema(env.DB)
 return {claims,accountId}
}
async function groupSnapshot(db,accountId,groupId){
 const membership=(await groupRows(db,'SELECT member_id,role FROM group_members WHERE group_id=? AND account_id=?',[groupId,accountId]))[0]
 if(!membership)return null
 const group=(await groupRows(db,'SELECT id,name,description,icon_key,category,visibility,join_mode,capacity,member_count FROM groups WHERE id=?',[groupId]))[0]
 if(!group)return null
 const rows=await groupRows(db,'SELECT m.member_id,m.role,m.account_id,m.joined,m.nickname AS member_nickname,p.profile_id,p.nickname,p.avatar_key FROM group_members m JOIN group_profiles p ON p.account_id=m.account_id WHERE m.group_id=?',[groupId])
 for(const row of rows){
  const stats=await profileStats(db,row.account_id,row.joined)
  row.today_ms=stats.today
  row.week_ms=stats.week
  row.month_ms=stats.month
 }
 const blocks=await groupRows(db,'SELECT blocker_account_id,blocked_account_id FROM group_blocks WHERE blocker_account_id=? OR blocked_account_id=?',[accountId,accountId])
 const blocked=new Set()
 for(const row of blocks){
  if(row.blocker_account_id===accountId)blocked.add(row.blocked_account_id)
  if(row.blocked_account_id===accountId)blocked.add(row.blocker_account_id)
 }
 const pending=(await groupRows(db,"SELECT id,from_account_id,to_account_id FROM group_founder_transfers WHERE group_id=? AND status='pending'",[groupId]))[0]
 const toMember=pending?(await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=? AND account_id=?',[groupId,pending.to_account_id]))[0]:null
 return {group:{id:group.id,name:group.name,description:group.description,iconKey:group.icon_key,category:group.category,visibility:group.visibility,joinMode:group.join_mode,capacity:group.capacity,memberCount:group.member_count},me:{memberId:membership.member_id,role:membership.role},members:rows.map(row=>publicMember(row,blocked.has(row.account_id)&&row.account_id!==accountId,accountId)),transfer:pending?{id:pending.id,toMemberId:toMember?.member_id||'',mine:pending.to_account_id===accountId,offered:pending.from_account_id===accountId}:null}
}
async function groupsApi(r,env,deps){
 if(r.method!=='POST')return json({},405)
 const mime=r.headers.get('content-type')
 if(mime!=='application/json')return json({},403)
 const auth=await groupsAuth(r,env,deps)
 if(auth.error)return auth.error
 let body
 try{body=await readLimited(r)}catch(e){return json({},e instanceof RangeError?413:400)}
 if(!body||typeof body.action!=='string')return json({},400)
 const db=env.DB,accountId=auth.accountId
 groupMeter.reads=0;groupMeter.writes=0
 const profile=await ensureProfile(db,accountId)
 await purgeExpiredReports(db)
 if(body.action==='profile')return json({profile:publicProfile(profile),reviewer:isGroupReviewer(env,accountId),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 if(body.action==='updateProfile'){
  const nickname=cleanNickname(body.nickname)
  const avatarKey=cleanAvatarKey(body.avatarKey)
  if(nickname===null||avatarKey===null)return json({},400)
  noteGroupMeta(await db.prepare('UPDATE group_profiles SET nickname=?,avatar_key=?,updated=? WHERE account_id=?').bind(nickname,avatarKey,Math.floor(Date.now()/1000),accountId).run())
  return json({profile:publicProfile(await ensureProfile(db,accountId)),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='memberProfile'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
  const viewer=(await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!viewer)return json({},403)
  const target=(await groupRows(db,'SELECT m.member_id,m.account_id,m.nickname AS member_nickname,p.profile_id,p.nickname,p.avatar_key,p.share_live,p.share_lesson,p.share_profile,p.share_subjects,p.share_rank,p.share_goal FROM group_members m JOIN group_profiles p ON p.account_id=m.account_id WHERE m.group_id=? AND m.member_id=?',[body.groupId,body.memberId]))[0]
  if(!target)return json({},403)
  const blocked=(await groupRows(db,'SELECT 1 AS n FROM group_blocks WHERE (blocker_account_id=? AND blocked_account_id=?) OR (blocker_account_id=? AND blocked_account_id=?)',[accountId,target.account_id,target.account_id,accountId]))[0]
  if(blocked&&target.account_id!==accountId)return json({},403)
  const self=target.account_id===accountId
  const profile=sharedProfileView(target,self)
  const joined=(await groupRows(db,'SELECT joined FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
  const stats=await profileStats(db,target.account_id,joined?.joined)
  profile.stats={today:stats.today,week:stats.week,month:stats.month,last7:stats.last7}
  profile.subjects=stats.subjects
  profile.achievements=await listGroupAchievements(db,body.groupId)
  return json({memberId:target.member_id,profile,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='timerStart'){
  const timerRun=typeof body.timerRun==='string'&&body.timerRun.length>=8&&body.timerRun.length<=80?body.timerRun:null
  if(!timerRun)return json({},400)
  const existing=(await groupRows(db,'SELECT session_id,started_at,status FROM social_timer_sessions WHERE account_id=? AND timer_run=?',[accountId,timerRun]))[0]
  if(existing)return json({sessionId:existing.session_id,startedAt:existing.started_at,status:existing.status,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  const open=(await groupRows(db,'SELECT session_id,started_at,status,timer_run FROM social_timer_sessions WHERE account_id=? AND status IN (\'open\',\'paused\')',[accountId]))[0]
  if(open&&open.timer_run===timerRun)return json({sessionId:open.session_id,startedAt:open.started_at,status:open.status,reused:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  if(open)noteGroupMeta(await db.prepare('UPDATE social_timer_sessions SET status=\'closed\',ended_at=?,verified=0 WHERE session_id=?').bind(Date.now(),open.session_id).run())
  const sessionId=crypto.randomUUID(),startedAt=Date.now()
  const lesson=Number.isSafeInteger(body.lesson)?body.lesson:null
  noteGroupMeta(await db.prepare('INSERT INTO social_timer_sessions(session_id,account_id,timer_run,started_at,status,lesson,created) VALUES(?,?,?,?,\'open\',?,?)').bind(sessionId,accountId,timerRun,startedAt,lesson,Math.floor(startedAt/1000)).run())
  return json({sessionId,startedAt,status:'open',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='timerPause'||body.action==='timerResume'){
  if(typeof body.sessionId!=='string')return json({},400)
  const row=(await groupRows(db,'SELECT session_id,status,pause_started,paused_ms FROM social_timer_sessions WHERE session_id=? AND account_id=?',[body.sessionId,accountId]))[0]
  if(!row)return json({},403)
  const now=Date.now()
  if(body.action==='timerPause'&&row.status==='open')noteGroupMeta(await db.prepare('UPDATE social_timer_sessions SET status=\'paused\',pause_started=? WHERE session_id=?').bind(now,row.session_id).run())
  if(body.action==='timerResume'&&row.status==='paused')noteGroupMeta(await db.prepare('UPDATE social_timer_sessions SET status=\'open\',paused_ms=?,pause_started=NULL WHERE session_id=?').bind(row.paused_ms+(row.pause_started?now-row.pause_started:0),row.session_id).run())
  return json({sessionId:row.session_id,status:body.action==='timerPause'?'paused':'open',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='timerFinish'){
  if(typeof body.sessionId!=='string')return json({error:'unverified'},409)
  const row=(await groupRows(db,'SELECT session_id,started_at,ended_at,paused_ms,pause_started,status,lesson,verified FROM social_timer_sessions WHERE session_id=? AND account_id=?',[body.sessionId,accountId]))[0]
  if(!row)return json({error:'unverified'},409)
  if(row.verified)return json({sessionId:row.session_id,verified:true,duplicate:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  const endedAt=Date.now()
  let paused=row.paused_ms||0
  if(row.status==='paused'&&row.pause_started)paused+=endedAt-row.pause_started
  const serverMs=Math.max(0,endedAt-row.started_at-paused)
  const claimed=Number.isSafeInteger(body.elapsedMs)?body.elapsedMs:serverMs
  if(claimed<=0||claimed>12*3600000)return json({error:'session_too_long'},400)
  if(claimed>serverMs+120000&&serverMs>=120000)return json({error:'session_impossible'},400)
  const activeMs=claimed
  await addVerifiedDaily(db,accountId,endedAt-activeMs,endedAt,row.lesson)
  noteGroupMeta(await db.prepare('UPDATE social_timer_sessions SET status=\'done\',ended_at=?,paused_ms=?,pause_started=NULL,verified=1 WHERE session_id=? AND verified=0').bind(endedAt,paused,row.session_id).run())
  return json({sessionId:row.session_id,verified:true,ms:activeMs,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='timerCredit'){
  const timerRun=typeof body.timerRun==='string'&&body.timerRun.length>=8&&body.timerRun.length<=80?body.timerRun:null
  const elapsedMs=Number.isSafeInteger(body.elapsedMs)?body.elapsedMs:0
  if(!timerRun||elapsedMs<=0||elapsedMs>12*3600000)return json({error:'session_impossible'},400)
  const existing=(await groupRows(db,'SELECT session_id,verified FROM social_timer_sessions WHERE account_id=? AND timer_run=?',[accountId,timerRun]))[0]
  if(existing?.verified)return json({sessionId:existing.session_id,verified:true,duplicate:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  const endedAt=Date.now(),lesson=Number.isSafeInteger(body.lesson)?body.lesson:null
  if(existing){
   await addVerifiedDaily(db,accountId,endedAt-elapsedMs,endedAt,lesson)
   noteGroupMeta(await db.prepare('UPDATE social_timer_sessions SET status=\'done\',ended_at=?,verified=1 WHERE session_id=? AND verified=0').bind(endedAt,existing.session_id).run())
   return json({sessionId:existing.session_id,verified:true,ms:elapsedMs,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const sessionId=crypto.randomUUID()
  await addVerifiedDaily(db,accountId,endedAt-elapsedMs,endedAt,lesson)
  noteGroupMeta(await db.prepare('INSERT INTO social_timer_sessions(session_id,account_id,timer_run,started_at,ended_at,status,lesson,verified,created) VALUES(?,?,?,?,?,\'done\',?,1,?)').bind(sessionId,accountId,timerRun,endedAt-elapsedMs,endedAt,lesson,Math.floor(endedAt/1000)).run())
  return json({sessionId,verified:true,ms:elapsedMs,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='rank'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const period=['day','week','month'].includes(body.period)?body.period:'day'
  const membership=(await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership)return json({},403)
  const range=periodRange(period)
  const members=await groupRows(db,'SELECT m.member_id,m.account_id,m.joined,m.nickname AS member_nickname,p.nickname,p.avatar_key FROM group_members m JOIN group_profiles p ON p.account_id=m.account_id WHERE m.group_id=?',[body.groupId])
  const blocks=await groupRows(db,'SELECT blocker_account_id,blocked_account_id FROM group_blocks WHERE blocker_account_id=? OR blocked_account_id=?',[accountId,accountId])
  const blocked=new Set()
  for(const row of blocks){
   if(row.blocker_account_id===accountId)blocked.add(row.blocked_account_id)
   if(row.blocked_account_id===accountId)blocked.add(row.blocker_account_id)
  }
  const presence=body.activeOnly?await readRoomPresence(env,body.groupId):{}
  const rows=[]
  for(const member of members){
   const self=member.account_id===accountId
   if(!self&&blocked.has(member.account_id))continue
   if(body.activeOnly){
    const live=presence[member.member_id]
    if(!live||live.status!=='studying'||Date.now()-live.updatedAt>groupLiveTtlMs)continue
   }
   const daily=await readDaily(db,member.account_id)
   const totals=sumDays(daily,range.start,range.end,istanbulDay(member.joined*1000))
   rows.push({memberId:member.member_id,nickname:member.member_nickname||member.nickname||'',avatarKey:member.avatar_key||'default',ms:totals.ms,self})
  }
  rows.sort((a,b)=>b.ms-a.ms||a.memberId.localeCompare(b.memberId))
  const ranked=rows.map((row,i)=>({rank:i+1,...row}))
  return json({period,range,rows:ranked,me:ranked.find(r=>r.self)||null,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='goalGet'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const membership=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership)return json({},403)
  const goal=await currentGoal(db,body.groupId)
  await awardGroupAchievements(db,body.groupId,goal?.week_start||weekBounds().start,goal?.contributors||0)
  const archive=await groupRows(db,"SELECT id,week_start,target_ms,started_at,progress_ms,status FROM group_goals WHERE group_id=? AND status IN ('done','archived') ORDER BY week_start DESC LIMIT 12",[body.groupId])
  const week=weekBounds()
  return json({goal:goal?{id:goal.id,weekStart:goal.week_start,weekEnd:week.end,targetMs:goal.target_ms,startedAt:goal.started_at,progressMs:goal.progressMs,status:goal.status,celebrate:!!goal.celebrate,contributors:goal.contributors||0}:null,archive:archive.map(row=>({id:row.id,weekStart:row.week_start,targetMs:row.target_ms,progressMs:row.progress_ms,status:row.status,startedAt:row.started_at})),achievements:await listGroupAchievements(db,body.groupId),canEdit:membership.role==='founder'||membership.role==='admin',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='goalSet'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const membership=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership||!['founder','admin'].includes(membership.role))return json({},403)
  const targetMs=Number(body.targetMs)
  if(!Number.isSafeInteger(targetMs)||targetMs<60000||targetMs>200*3600000)return json({},400)
  await currentGoal(db,body.groupId)
  const week=weekBounds()
  const active=(await groupRows(db,"SELECT id FROM group_goals WHERE group_id=? AND status='active'",[body.groupId]))[0]
  const now=Date.now()
  if(active)noteGroupMeta(await db.prepare('UPDATE group_goals SET target_ms=?,updated=? WHERE id=?').bind(targetMs,Math.floor(now/1000),active.id).run())
  else noteGroupMeta(await db.prepare('INSERT INTO group_goals(id,group_id,week_start,target_ms,started_at,progress_ms,status,created_by,created,updated) VALUES(?,?,?,?,?,0,\'active\',?,?,?)').bind(crypto.randomUUID(),body.groupId,week.start,targetMs,now,accountId,Math.floor(now/1000),Math.floor(now/1000)).run())
  const goal=await currentGoal(db,body.groupId)
  return json({goal:goal?{id:goal.id,weekStart:goal.week_start,targetMs:goal.target_ms,startedAt:goal.started_at,progressMs:goal.progressMs,status:goal.status,celebrate:!!goal.celebrate}:null,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='goalClear'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const membership=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership||!['founder','admin'].includes(membership.role))return json({},403)
  const active=(await groupRows(db,"SELECT id,target_ms,started_at FROM group_goals WHERE group_id=? AND status='active'",[body.groupId]))[0]
  if(active){
   const live=await goalProgress(db,body.groupId,active)
   noteGroupMeta(await db.prepare("UPDATE group_goals SET status='archived',progress_ms=?,updated=? WHERE id=?").bind(live.ms,Math.floor(Date.now()/1000),active.id).run())
  }
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='leave'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const membership=(await groupRows(db,'SELECT role,member_id FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership)return json({},403)
  if(membership.role==='founder')return json({error:'founder_must_transfer'},409)
  noteGroupMeta(await db.prepare('DELETE FROM group_members WHERE group_id=? AND account_id=?').bind(body.groupId,accountId).run())
  noteGroupMeta(await db.prepare('UPDATE groups SET member_count=(SELECT COUNT(*) FROM group_members WHERE group_id=?),updated=? WHERE id=?').bind(body.groupId,Math.floor(Date.now()/1000),body.groupId).run())
  await kickMemberRoom(env,body.groupId,membership.member_id)
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='share'){
  const flag=v=>v===true?1:v===false?0:null
  const next={live:flag(body.live),lesson:flag(body.lesson),profile:flag(body.profile),subjects:flag(body.subjects),rank:flag(body.rank),goal:flag(body.goal)}
  if(Object.values(next).some(v=>v===null))return json({},400)
  noteGroupMeta(await db.prepare('UPDATE group_profiles SET share_live=?,share_lesson=?,share_profile=?,share_subjects=?,share_rank=?,share_goal=?,updated=? WHERE account_id=?').bind(next.live,next.lesson,next.profile,next.subjects,next.rank,next.goal,Math.floor(Date.now()/1000),accountId).run())
  await refreshSharedPresence(env,accountId)
  return json({profile:publicProfile(await ensureProfile(db,accountId)),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='presence')return publishPresence(env,accountId,body)
 if(body.action==='room'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const snapshot=await groupSnapshot(db,accountId,body.groupId)
  if(!snapshot)return json({},403)
  applyLivePresence(snapshot,await groupLiveRows(db,body.groupId),await readRoomPresence(env,body.groupId),accountId)
  snapshot.studyingCount=(snapshot.members||[]).filter(m=>m.status==='studying').length
  return json({...snapshot,serverTime:Date.now(),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='create'){
  const name=typeof body.name==='string'?body.name.trim():''
  const description=typeof body.description==='string'?body.description.trim():''
  const iconKey=typeof body.iconKey==='string'&&/^[a-z0-9-]{1,24}$/.test(body.iconKey)?body.iconKey:'default'
  const category=groupCategories.has(body.category)?body.category:'genel'
  const visibility=body.visibility==='private'?'private':body.visibility==='public'?'public':null
  const joinMode=body.joinMode==='approval'?'approval':body.joinMode==='open'?'open':null
  const capacity=0
  const nickname=cleanNickname(body.nickname==null||body.nickname===''?(profile.nickname||'Üye'):body.nickname)
  if(!name||name.length>40||description.length>8000||!visibility||!joinMode||nickname===null||!nickname)return json({},400)
  const owned=(await groupRows(db,'SELECT COUNT(*) AS n FROM group_members WHERE account_id=?',[accountId]))[0]
  if((owned?.n||0)>=3)return json({error:'group_limit'},409)
  const idem=typeof body.idempotencyKey==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(body.idempotencyKey)?body.idempotencyKey:null
  if(body.idempotencyKey!=null&&!idem)return json({},400)
  if(idem){
   const prior=(await groupRows(db,'SELECT response FROM group_idempotency WHERE account_id=? AND idem_key=?',[accountId,idem]))[0]
   if(prior?.response)return json({...JSON.parse(prior.response),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const now=Math.floor(Date.now()/1000),groupId=crypto.randomUUID(),memberId=crypto.randomUUID()
  const created={groupId,memberId,role:'founder'}
  let inviteCode=null,inviteHash=null
  if(visibility==='private'){
   inviteCode=newInviteCode()
   inviteHash=await sha256('odak-invite-v1:'+inviteCode)
   created.inviteCode=inviteCode
  }
  try{
   const statements=[
    db.prepare('INSERT INTO groups(id,name,description,icon_key,category,visibility,join_mode,capacity,member_count,founder_account_id,created,updated) VALUES(?,?,?,?,?,?,?,?,1,?,?,?)').bind(groupId,name,description,iconKey,category,visibility,joinMode,capacity,accountId,now,now),
    db.prepare('INSERT INTO group_members(group_id,account_id,member_id,role,joined,nickname) VALUES(?,?,?,?,?,?)').bind(groupId,accountId,memberId,'founder',now,nickname)
   ]
   if(inviteHash)statements.push(db.prepare('INSERT INTO group_invites(group_id,token_hash,created) VALUES(?,?,?)').bind(groupId,inviteHash,now))
   if(idem)statements.push(db.prepare('INSERT INTO group_idempotency(account_id,idem_key,action,response,created) VALUES(?,?,?,?,?)').bind(accountId,idem,'create',JSON.stringify(created),now))
   await db.batch(statements)
  }catch(e){
   if(idem){
    const prior=(await groupRows(db,'SELECT response FROM group_idempotency WHERE account_id=? AND idem_key=?',[accountId,idem]))[0]
    if(prior?.response)return json({...JSON.parse(prior.response),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
   }
   if(String(e?.message||e).includes('group_limit'))return json({error:'group_limit'},409)
   throw e
  }
  return json({...created,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='join'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const idem=typeof body.idempotencyKey==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(body.idempotencyKey)?body.idempotencyKey:null
  if(body.idempotencyKey!=null&&!idem)return json({},400)
  if(idem){
   const prior=(await groupRows(db,'SELECT response FROM group_idempotency WHERE account_id=? AND idem_key=?',[accountId,idem]))[0]
   if(prior?.response)return json({...JSON.parse(prior.response),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const existing=(await groupRows(db,'SELECT member_id,role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(existing)return json({groupId:body.groupId,memberId:existing.member_id,role:existing.role,status:'member',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  const group=(await groupRows(db,'SELECT id,visibility,join_mode,capacity,member_count FROM groups WHERE id=?',[body.groupId]))[0]
  if(!group)return json({},404)
  if(group.visibility==='private'){
   const nowInvite=Math.floor(Date.now()/1000)
   if(await inviteLimited(db,accountId,nowInvite))return json({error:'invite_limited'},429)
   const code=typeof body.inviteCode==='string'?body.inviteCode.trim():''
   if(!code||code.length>64){
    await noteInviteAttempt(db,accountId,nowInvite)
    return json({error:'invite_required'},403)
   }
   const hash=await sha256('odak-invite-v1:'+code)
   const invite=(await groupRows(db,'SELECT group_id FROM group_invites WHERE group_id=? AND token_hash=?',[body.groupId,hash]))[0]
   if(!invite){
    await noteInviteAttempt(db,accountId,nowInvite)
    return json({error:'invite_invalid'},403)
   }
  }
  const nickname=cleanNickname(body.nickname==null||body.nickname===''?(profile.nickname||'Üye'):body.nickname)
  if(nickname===null||!nickname)return json({},400)
  const owned=(await groupRows(db,'SELECT COUNT(*) AS n FROM group_members WHERE account_id=?',[accountId]))[0]
  if((owned?.n||0)>=3)return json({error:'group_limit'},409)
  const now=Math.floor(Date.now()/1000)
  if(group.join_mode==='approval'){
   const requestId=crypto.randomUUID()
   try{
    await db.prepare('INSERT INTO group_join_requests(id,group_id,account_id,status,created,nickname) VALUES(?,?,?,?,?,?)').bind(requestId,body.groupId,accountId,'pending',now,nickname).run()
   }catch{
    const pending=(await groupRows(db,'SELECT id,status FROM group_join_requests WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
    if(pending)return json({groupId:body.groupId,requestId:pending.id,status:pending.status,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
    throw Error('join_request_failed')
   }
   const pending={groupId:body.groupId,requestId,status:'pending'}
   if(idem)await db.prepare('INSERT OR IGNORE INTO group_idempotency(account_id,idem_key,action,response,created) VALUES(?,?,?,?,?)').bind(accountId,idem,'join',JSON.stringify(pending),now).run()
   return json({...pending,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const memberId=crypto.randomUUID()
  const joined={groupId:body.groupId,memberId,role:'member',status:'member'}
  try{
   const statements=[db.prepare('INSERT INTO group_members(group_id,account_id,member_id,role,joined,nickname) VALUES(?,?,?,?,?,?)').bind(body.groupId,accountId,memberId,'member',now,nickname)]
   if(idem)statements.push(db.prepare('INSERT INTO group_idempotency(account_id,idem_key,action,response,created) VALUES(?,?,?,?,?)').bind(accountId,idem,'join',JSON.stringify(joined),now))
   await db.batch(statements)
  }catch(e){
   if(idem){
    const prior=(await groupRows(db,'SELECT response FROM group_idempotency WHERE account_id=? AND idem_key=?',[accountId,idem]))[0]
    if(prior?.response)return json({...JSON.parse(prior.response),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
   }
   const again=(await groupRows(db,'SELECT member_id,role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
   if(again)return json({groupId:body.groupId,memberId:again.member_id,role:again.role,status:'member',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
   if(String(e?.message||e).includes('group_limit'))return json({error:'group_limit'},409)
   throw e
  }
  return json({...joined,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='approve'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.requestId!=='string'||!/^[0-9a-f-]{36}$/.test(body.requestId))return json({},400)
  const idem=typeof body.idempotencyKey==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(body.idempotencyKey)?body.idempotencyKey:null
  if(body.idempotencyKey!=null&&!idem)return json({},400)
  if(idem){
   const prior=(await groupRows(db,'SELECT response FROM group_idempotency WHERE account_id=? AND idem_key=?',[accountId,idem]))[0]
   if(prior?.response)return json({...JSON.parse(prior.response),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(actor?.role))return json({},403)
  const request=(await groupRows(db,'SELECT id,account_id,status FROM group_join_requests WHERE id=? AND group_id=?',[body.requestId,body.groupId]))[0]
  if(!request||request.status!=='pending')return json({},404)
  const already=(await groupRows(db,'SELECT member_id,role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,request.account_id]))[0]
  if(already){
   await db.prepare("UPDATE group_join_requests SET status='accepted' WHERE id=?").bind(request.id).run()
   return json({groupId:body.groupId,memberId:already.member_id,role:already.role,status:'member',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const owned=(await groupRows(db,'SELECT COUNT(*) AS n FROM group_members WHERE account_id=?',[request.account_id]))[0]
  if((owned?.n||0)>=3)return json({error:'group_limit'},409)
  const requestNick=(await groupRows(db,'SELECT nickname FROM group_join_requests WHERE id=?',[request.id]))[0]
  const nickname=cleanNickname(requestNick?.nickname||'Üye')||'Üye'
  const now=Math.floor(Date.now()/1000),memberId=crypto.randomUUID()
  const approved={groupId:body.groupId,memberId,role:'member',status:'member'}
  try{
   const statements=[
    db.prepare('INSERT INTO group_members(group_id,account_id,member_id,role,joined,nickname) VALUES(?,?,?,?,?,?)').bind(body.groupId,request.account_id,memberId,'member',now,nickname),
    db.prepare("UPDATE group_join_requests SET status='accepted' WHERE id=? AND status='pending'").bind(request.id)
   ]
   if(idem)statements.push(db.prepare('INSERT INTO group_idempotency(account_id,idem_key,action,response,created) VALUES(?,?,?,?,?)').bind(accountId,idem,'approve',JSON.stringify(approved),now))
   await db.batch(statements)
  }catch(e){
   if(idem){
    const prior=(await groupRows(db,'SELECT response FROM group_idempotency WHERE account_id=? AND idem_key=?',[accountId,idem]))[0]
    if(prior?.response)return json({...JSON.parse(prior.response),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
   }
   if(String(e?.message||e).includes('group_limit'))return json({error:'group_limit'},409)
   throw e
  }
  return json({...approved,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='list'){
  const listed=await groupRows(db,'SELECT g.id,g.name,g.description,g.icon_key,g.category,g.member_count,g.capacity,g.visibility,g.join_mode,m.role,m.member_id,m.nickname FROM group_members m JOIN groups g ON g.id=m.group_id WHERE m.account_id=?',[accountId])
  const groups=[]
  for(const row of listed){
   groups.push({id:row.id,name:row.name,description:row.description,iconKey:row.icon_key,memberCount:row.member_count,visibility:row.visibility,joinMode:row.join_mode,role:row.role,memberId:row.member_id,nickname:row.nickname||'',studyingCount:await groupStudyingCount(env,row.id)})
  }
  return json({groups,slots:{used:listed.length,max:3},meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='get'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const snapshot=await groupSnapshot(db,accountId,body.groupId)
  if(snapshot){
   applyLivePresence(snapshot,await groupLiveRows(db,body.groupId),await readRoomPresence(env,body.groupId),accountId)
   snapshot.studyingCount=(snapshot.members||[]).filter(m=>m.status==='studying').length
   return json({...snapshot,serverTime:Date.now(),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const group=(await groupRows(db,'SELECT id,name,description,icon_key,category,visibility,join_mode,capacity,member_count FROM groups WHERE id=?',[body.groupId]))[0]
  if(!group||group.visibility!=='public')return json({},403)
  return json({group:publicGroupMeta(group),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='discover'){
  const q=typeof body.q==='string'?body.q.trim():''
  if(q.length>40)return json({},400)
  const category=groupCategories.has(body.category)?body.category:null
  if(body.category!=null&&body.category!==''&&!category)return json({},400)
  const page=Number.isSafeInteger(body.page)&&body.page>0?body.page:1
  const pageSize=Number.isSafeInteger(body.pageSize)&&body.pageSize>0?Math.min(body.pageSize,20):10
  const hasSpace=body.hasSpace===true
  const capacity=body.capacity==null||body.capacity===''?null:Number(body.capacity)
  if(capacity!=null&&!groupCapacities.has(capacity))return json({},400)
  const joinMode=body.joinMode==null||body.joinMode===''?null:(body.joinMode==='open'||body.joinMode==='approval'?body.joinMode:null)
  if(body.joinMode!=null&&body.joinMode!==''&&!joinMode)return json({},400)
  const where=['1=1'],binds=[]
  if(q){where.push("name LIKE ? ESCAPE '\\'");binds.push('%'+likeSafe(q)+'%')}
  const offset=(page-1)*pageSize
  const listed=await groupRows(db,'SELECT id,name,description,icon_key,category,visibility,join_mode,capacity,member_count FROM groups WHERE '+where.join(' AND ')+' ORDER BY member_count DESC, id DESC LIMIT ? OFFSET ?',[...binds,pageSize+1,offset])
  const mine=new Set((await groupRows(db,'SELECT group_id FROM group_members WHERE account_id=?',[accountId])).map(row=>row.group_id))
  return json({groups:listed.slice(0,pageSize).map(row=>({...publicGroupMeta(row),joined:mine.has(row.id)})),page,pageSize,hasMore:listed.length>pageSize,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='invite'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(actor?.role))return json({},403)
  const existing=(await groupRows(db,'SELECT group_id FROM group_invites WHERE group_id=?',[body.groupId]))[0]
  if(existing&&body.renew!==true)return json({groupId:body.groupId,active:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  const now=Math.floor(Date.now()/1000),inviteCode=newInviteCode(),inviteHash=await sha256('odak-invite-v1:'+inviteCode)
  await db.prepare('INSERT OR REPLACE INTO group_invites(group_id,token_hash,created) VALUES(?,?,?)').bind(body.groupId,inviteHash,now).run()
  return json({groupId:body.groupId,inviteCode,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='resolveInvite'){
  const now=Math.floor(Date.now()/1000)
  if(await inviteLimited(db,accountId,now))return json({error:'invite_limited'},429)
  const code=typeof body.inviteCode==='string'?body.inviteCode.trim():''
  if(!code||code.length>64){
   await noteInviteAttempt(db,accountId,now)
   return json({error:'invite_invalid'},403)
  }
  const hash=await sha256('odak-invite-v1:'+code)
  const invite=(await groupRows(db,'SELECT group_id FROM group_invites WHERE token_hash=?',[hash]))[0]
  if(!invite){
   await noteInviteAttempt(db,accountId,now)
   return json({error:'invite_invalid'},403)
  }
  const group=(await groupRows(db,'SELECT id,name,description,icon_key,category,visibility,join_mode,capacity,member_count FROM groups WHERE id=?',[invite.group_id]))[0]
  if(!group)return json({},404)
  return json({group:publicGroupMeta(group),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='updateGroup'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(actor?.role!=='founder')return json({},403)
  const current=(await groupRows(db,'SELECT name,description,icon_key,category,visibility,join_mode,capacity,member_count FROM groups WHERE id=?',[body.groupId]))[0]
  if(!current)return json({},404)
  const name=body.name==null?current.name:(typeof body.name==='string'?body.name.trim():'')
  const description=body.description==null?current.description:(typeof body.description==='string'?body.description.trim():'')
  const iconKey=body.iconKey==null?current.icon_key:(typeof body.iconKey==='string'&&/^[a-z0-9-]{1,24}$/.test(body.iconKey)?body.iconKey:null)
  const category=body.category==null?current.category:(groupCategories.has(body.category)?body.category:null)
  const visibility=body.visibility==null?current.visibility:(body.visibility==='private'||body.visibility==='public'?body.visibility:null)
  const joinMode=body.joinMode==null?current.join_mode:(body.joinMode==='approval'||body.joinMode==='open'?body.joinMode:null)
  const capacity=current.capacity
  if(!name||name.length>40||description.length>8000||!iconKey||!category||!visibility||!joinMode)return json({},400)
  const now=Math.floor(Date.now()/1000)
  noteGroupMeta(await db.prepare('UPDATE groups SET name=?,description=?,icon_key=?,category=?,visibility=?,join_mode=?,capacity=?,updated=? WHERE id=?').bind(name,description,iconKey,category,visibility,joinMode,capacity,now,body.groupId).run())
  let inviteCode=null
  if(visibility==='private'){
   const existing=(await groupRows(db,'SELECT group_id FROM group_invites WHERE group_id=?',[body.groupId]))[0]
   if(!existing){
    inviteCode=newInviteCode()
    await db.prepare('INSERT INTO group_invites(group_id,token_hash,created) VALUES(?,?,?)').bind(body.groupId,await sha256('odak-invite-v1:'+inviteCode),now).run()
   }
  }
  return json({ok:true,inviteCode,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='requests'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(actor?.role))return json({},403)
  const rows=await groupRows(db,"SELECT r.id,r.created,r.nickname,p.nickname AS profile_nickname FROM group_join_requests r LEFT JOIN group_profiles p ON p.account_id=r.account_id WHERE r.group_id=? AND r.status='pending' ORDER BY r.created",[body.groupId])
  return json({requests:rows.map(row=>({requestId:row.id,nickname:row.nickname||row.profile_nickname||'Üye',created:row.created})),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='reject'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.requestId!=='string'||!/^[0-9a-f-]{36}$/.test(body.requestId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(actor?.role))return json({},403)
  const request=(await groupRows(db,"SELECT id FROM group_join_requests WHERE id=? AND group_id=? AND status='pending'",[body.requestId,body.groupId]))[0]
  if(!request)return json({},404)
  noteGroupMeta(await db.prepare("UPDATE group_join_requests SET status='rejected' WHERE id=? AND status='pending'").bind(request.id).run())
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='kick'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(actor?.role))return json({},403)
  const target=(await groupRows(db,'SELECT account_id,role,member_id FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
  if(!target)return json({},404)
  if(target.account_id===accountId||target.role==='founder')return json({},403)
  if(actor.role==='admin'&&target.role!=='member')return json({},403)
  noteGroupMeta(await db.prepare('DELETE FROM group_members WHERE group_id=? AND account_id=?').bind(body.groupId,target.account_id).run())
  noteGroupMeta(await db.prepare('UPDATE groups SET member_count=(SELECT COUNT(*) FROM group_members WHERE group_id=?),updated=? WHERE id=?').bind(body.groupId,Math.floor(Date.now()/1000),body.groupId).run())
  await kickMemberRoom(env,body.groupId,target.member_id)
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='setRole'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
  const role=body.role==='admin'||body.role==='member'?body.role:null
  if(!role)return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(actor?.role!=='founder')return json({},403)
  const target=(await groupRows(db,'SELECT account_id,role FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
  if(!target||target.role==='founder'||target.account_id===accountId)return json({},403)
  noteGroupMeta(await db.prepare('UPDATE group_members SET role=? WHERE group_id=? AND account_id=?').bind(role,body.groupId,target.account_id).run())
  return json({ok:true,role,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='transferOffer'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(actor?.role!=='founder')return json({},403)
  const target=(await groupRows(db,'SELECT account_id,role FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
  if(!target||target.account_id===accountId)return json({},400)
  const now=Math.floor(Date.now()/1000),transferId=crypto.randomUUID()
  await db.batch([
   db.prepare("UPDATE group_founder_transfers SET status='cancelled',updated=? WHERE group_id=? AND status='pending'").bind(now,body.groupId),
   db.prepare('INSERT INTO group_founder_transfers(id,group_id,from_account_id,to_account_id,status,created,updated) VALUES(?,?,?,?,?,?,?)').bind(transferId,body.groupId,accountId,target.account_id,'pending',now,now)
  ])
  return json({transferId,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='transferAccept'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const pending=(await groupRows(db,"SELECT id,from_account_id,to_account_id FROM group_founder_transfers WHERE group_id=? AND status='pending'",[body.groupId]))[0]
  if(!pending||pending.to_account_id!==accountId)return json({},403)
  const now=Math.floor(Date.now()/1000)
  const ok=await applyFounderTransfer(db,body.groupId,pending.from_account_id,accountId,now)
  if(!ok)return json({},409)
  return json({ok:true,role:'founder',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='transferCancel'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(actor?.role!=='founder')return json({},403)
  noteGroupMeta(await db.prepare("UPDATE group_founder_transfers SET status='cancelled',updated=? WHERE group_id=? AND status='pending'").bind(Math.floor(Date.now()/1000),body.groupId).run())
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='deleteGroup'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const actor=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(actor?.role!=='founder')return json({},403)
  await closeGroup(env,db,body.groupId)
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='announceList'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const membership=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership)return json({},403)
  const rows=await groupRows(db,'SELECT id,body,created,updated FROM group_announcements WHERE group_id=? ORDER BY created DESC LIMIT 8',[body.groupId])
  return json({announcements:rows.map(row=>({id:row.id,body:row.body,created:row.created,updated:row.updated,reportable:true})),canEdit:staffRole(membership.role),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='announceSet'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const membership=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(membership?.role))return json({},403)
  const text=cleanAnnouncement(body.body)
  if(!text)return json({},400)
  const now=Math.floor(Date.now()/1000)
  if(body.id!=null){
   if(typeof body.id!=='string'||!/^[0-9a-f-]{36}$/.test(body.id))return json({},400)
   const existing=(await groupRows(db,'SELECT id FROM group_announcements WHERE id=? AND group_id=?',[body.id,body.groupId]))[0]
   if(!existing)return json({},404)
   noteGroupMeta(await db.prepare('UPDATE group_announcements SET body=?,updated=? WHERE id=? AND group_id=?').bind(text,now,body.id,body.groupId).run())
   return json({id:body.id,body:text,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  }
  const count=(await groupRows(db,'SELECT COUNT(*) AS n FROM group_announcements WHERE group_id=?',[body.groupId]))[0]
  if((count?.n||0)>=8)return json({error:'announce_limit'},409)
  const id=crypto.randomUUID()
  noteGroupMeta(await db.prepare('INSERT INTO group_announcements(id,group_id,body,created_by,created,updated) VALUES(?,?,?,?,?,?)').bind(id,body.groupId,text,accountId,now,now).run())
  return json({id,body:text,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='announceDelete'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.id!=='string'||!/^[0-9a-f-]{36}$/.test(body.id))return json({},400)
  const membership=(await groupRows(db,'SELECT role FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!staffRole(membership?.role))return json({},403)
  noteGroupMeta(await db.prepare('DELETE FROM group_announcements WHERE id=? AND group_id=?').bind(body.id,body.groupId).run())
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='block'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
  const viewer=(await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!viewer)return json({},403)
  const target=(await groupRows(db,'SELECT account_id FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
  if(!target||target.account_id===accountId)return json({},400)
  noteGroupMeta(await db.prepare('INSERT OR IGNORE INTO group_blocks(blocker_account_id,blocked_account_id,created) VALUES(?,?,?)').bind(accountId,target.account_id,Math.floor(Date.now()/1000)).run())
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='unblock'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId)||typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
  const viewer=(await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!viewer)return json({},403)
  const target=(await groupRows(db,'SELECT account_id FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
  if(!target)return json({},404)
  noteGroupMeta(await db.prepare('DELETE FROM group_blocks WHERE blocker_account_id=? AND blocked_account_id=?').bind(accountId,target.account_id).run())
  return json({ok:true,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='report'){
  if(typeof body.groupId!=='string'||!/^[0-9a-f-]{36}$/.test(body.groupId))return json({},400)
  const kind=body.kind==='member'||body.kind==='group'||body.kind==='announcement'?body.kind:null
  const reason=cleanReportReason(body.reason)
  if(!kind||!reason)return json({},400)
  const membership=(await groupRows(db,'SELECT member_id FROM group_members WHERE group_id=? AND account_id=?',[body.groupId,accountId]))[0]
  if(!membership)return json({},403)
  const now=Math.floor(Date.now()/1000)
  if(await reportLimited(db,accountId,now))return json({error:'report_limited'},429)
  let targetId=body.groupId
  if(kind==='member'){
   if(typeof body.memberId!=='string'||!/^[0-9a-f-]{36}$/.test(body.memberId))return json({},400)
   const target=(await groupRows(db,'SELECT account_id,member_id FROM group_members WHERE group_id=? AND member_id=?',[body.groupId,body.memberId]))[0]
   if(!target||target.account_id===accountId)return json({},400)
   targetId=target.member_id
  }
  if(kind==='announcement'){
   if(typeof body.announcementId!=='string'||!/^[0-9a-f-]{36}$/.test(body.announcementId))return json({},400)
   const announcement=(await groupRows(db,'SELECT id FROM group_announcements WHERE id=? AND group_id=?',[body.announcementId,body.groupId]))[0]
   if(!announcement)return json({},404)
   targetId=announcement.id
  }
  const existing=(await groupRows(db,"SELECT id,status FROM group_reports WHERE reporter_account_id=? AND target_kind=? AND target_id=? AND status IN ('open','reviewing')",[accountId,kind,targetId]))[0]
  if(existing)return json({id:existing.id,status:existing.status,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
  const id=crypto.randomUUID()
  noteGroupMeta(await db.prepare('INSERT INTO group_reports(id,reporter_account_id,target_kind,target_id,group_id,reason,status,created,updated) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,accountId,kind,targetId,body.groupId,reason,'open',now,now).run())
  return json({id,status:'open',meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='reportList'){
  if(!isGroupReviewer(env,accountId))return json({},403)
  const rows=await groupRows(db,"SELECT id,target_kind,target_id,group_id,reason,status,created,updated FROM group_reports WHERE status IN ('open','reviewing') ORDER BY created LIMIT 40",[])
  return json({reports:rows.map(row=>({id:row.id,kind:row.target_kind,targetId:row.target_id,groupId:row.group_id,reason:row.reason,status:row.status,created:row.created,updated:row.updated})),meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 if(body.action==='reportReview'){
  if(!isGroupReviewer(env,accountId))return json({},403)
  if(typeof body.id!=='string'||!/^[0-9a-f-]{36}$/.test(body.id))return json({},400)
  const status=body.status==='reviewing'||body.status==='closed'?body.status:null
  if(!status)return json({},400)
  const existing=(await groupRows(db,'SELECT id FROM group_reports WHERE id=?',[body.id]))[0]
  if(!existing)return json({},404)
  noteGroupMeta(await db.prepare('UPDATE group_reports SET status=?,updated=? WHERE id=?').bind(status,Math.floor(Date.now()/1000),body.id).run())
  return json({id:body.id,status,meter:{rowsRead:groupMeter.reads,rowsWritten:groupMeter.writes}})
 }
 return json({},400)
}
function groupRoomFor(env,id){return env.GROUPS.get(env.GROUPS.idFromName(id))}
async function groupsSocket(r,env,deps){
 const u=new URL(r.url)
 if(r.method!=='GET'||r.headers.get('upgrade')?.toLowerCase()!=='websocket')return json({},426)
 if(r.headers.get('origin')!==u.origin)return json({},403)
 const groupId=u.searchParams.get('group')
 if(!groupId||!/^[0-9a-f-]{36}$/.test(groupId)||[...u.searchParams.keys()].some(key=>key!=='group'))return json({},400)
 const protocols=(r.headers.get('sec-websocket-protocol')||'').split(',').map(x=>x.trim())
 if(protocols.length!==2||protocols[0]!==groupsProtocol||!protocols[1]||protocols[1].length>8192)return json({},403)
 if(!env.GROUPS||!env.FIREBASE_PROJECT_ID)return json({},503)
 let claims
 try{claims=await verifyFirebaseToken(protocols[1],env.FIREBASE_PROJECT_ID,deps)}catch{return json({},503)}
 const now=Math.floor((deps.now?deps.now():Date.now())/1000)
 if(!claims||claims.exp<=now)return json({},401)
 if(claims.email_verified!==true)return json({},403)
 const accountId=await sha256('firebase:'+claims.sub)
 if(claims.auth_time<await storageEpoch(env.DB))return json({},401)
 try{await vaultReady(env)}catch{return json({},503)}
 await groupsSchema(env.DB)
 await ensureProfile(env.DB,accountId)
 const snapshot=await groupSnapshot(env.DB,accountId,groupId)
 if(!snapshot)return json({},403)
 applyLivePresence(snapshot,await groupLiveRows(env.DB,groupId),await readRoomPresence(env,groupId),accountId)
 const room=groupRoomFor(env,groupId)
 const response=await room.fetch('https://odak.internal/subscribe',{headers:{
  Upgrade:'websocket','Sec-WebSocket-Protocol':groupsProtocol,
  'X-Odak-Member':snapshot.me.memberId,'X-Odak-Expires':String(claims.exp)
 }})
 if(response.status!==101)return json({},response.status===429?429:503)
 try{
  await room.fetch('https://odak.internal/snapshot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({member:snapshot.me.memberId,payload:{...snapshot,serverTime:Date.now()}})})
 }catch{
  try{response.webSocket?.close(1011,'snapshot failed')}catch{}
  return json({},503)
 }
 return response
}
async function apiHandler(r,env,deps={}){
 const u=new URL(r.url)
 if(u.pathname==='/api/live')return socketConnect(r,env,deps)
 if(u.pathname==='/api/groups/live')return groupsSocket(r,env,deps)
 if(u.pathname==='/api/groups')return groupsApi(r,env,deps)
 if(u.pathname==='/api/health'&&r.method==='GET'){
  const resetAt=await storageEpoch(env.DB)
  try{await vaultReady(env)}catch{return json({ready:false,error:'storage_unavailable'},503)}
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'8.8.9',transport:'binary-v1',sync:'event-v1',realtime:await realtimeReady(env)?'websocket-v1':false,offline:'trusted-v2',storage:storageFormat,encryption:'aes-gcm-v1',recovery:false,rateLimit:false,accountDelete:'server-v1',resetAt,transfer:false,firebaseAuth:Boolean(env.FIREBASE_PROJECT_ID)})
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
