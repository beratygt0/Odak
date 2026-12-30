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

async function readLimited(message,limit=maxBody){
 if(Number(message.headers.get('content-length'))>limit)throw new RangeError()
 const reader=message.body?.getReader()
 if(!reader)return null
 const decoder=new TextDecoder()
 let n=0,text=''
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  n+=value.length
  if(n>limit){await reader.cancel();throw new RangeError()}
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
// The site answers on two addresses. Both must share one room per account, or a
// device on the old address would miss changes made on the new one.
const roomName=(origin,id)=>(origin==='https://hubblestudy.com.tr'?'https://odak-yks.pages.dev':origin)+":"+id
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
/* Groups. Membership and credited time live in D1. One Durable Object per group
   relays live changes and keeps the ranking ready to read. */
const groupsProtocol='odak-groups-v1'
const maxGroupBody=40000,maxSessionMs=12*3600000,creditAgeMs=7*86400000,spanKeepMs=35*86400000
// A running timer sends events only. An open app confirms it at most hourly, so
// a longer silence is no longer shown as live.
const liveTtlMs=4*3600000
const roomPage=50
const groupRoles={member:['member','admin','founder'],staff:['admin','founder'],founder:['founder']}
const groupsSchemaCache=new WeakMap()
// Every epoch runs once per database, in one transaction.
const groupMigrations=[['groups-v12',[
 'CREATE TABLE IF NOT EXISTS groups_schema_meta (epoch TEXT PRIMARY KEY, applied_at INTEGER NOT NULL) WITHOUT ROWID',
 // capacity is a leftover column of the first test database; there is no member limit.
 "CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', visibility TEXT NOT NULL, join_mode TEXT NOT NULL, capacity INTEGER NOT NULL, member_count INTEGER NOT NULL, founder_account_id TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID",
 "CREATE TABLE IF NOT EXISTS group_members (group_id TEXT NOT NULL, account_id TEXT NOT NULL, member_id TEXT NOT NULL UNIQUE, role TEXT NOT NULL, joined INTEGER NOT NULL, nickname TEXT NOT NULL DEFAULT '', PRIMARY KEY (group_id, account_id)) WITHOUT ROWID",
 'CREATE INDEX IF NOT EXISTS group_members_account ON group_members(account_id)',
 "CREATE TRIGGER IF NOT EXISTS group_members_account_limit BEFORE INSERT ON group_members WHEN (SELECT COUNT(*) FROM group_members WHERE account_id=NEW.account_id) >= 3 BEGIN SELECT RAISE(ABORT,'group_limit'); END",
 'DROP TRIGGER IF EXISTS group_members_count_insert',
 'CREATE TRIGGER IF NOT EXISTS group_members_added AFTER INSERT ON group_members BEGIN UPDATE groups SET member_count=member_count+1 WHERE id=NEW.group_id; END',
 'CREATE TRIGGER IF NOT EXISTS group_members_removed AFTER DELETE ON group_members BEGIN UPDATE groups SET member_count=member_count-1 WHERE id=OLD.group_id; END',
 // status: pending; kicked (removed or refused, not an application); retry (a new application after that).
 "CREATE TABLE IF NOT EXISTS group_join_requests (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, account_id TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, nickname TEXT NOT NULL DEFAULT '', UNIQUE (group_id, account_id)) WITHOUT ROWID",
 'CREATE INDEX IF NOT EXISTS group_join_requests_account ON group_join_requests(account_id)',
 'CREATE TABLE IF NOT EXISTS group_invites (group_id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, created INTEGER NOT NULL) WITHOUT ROWID',
 'CREATE TABLE IF NOT EXISTS group_invite_attempts (account_id TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL) WITHOUT ROWID',
 'CREATE TABLE IF NOT EXISTS group_blocks (blocker_account_id TEXT NOT NULL, blocked_account_id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (blocker_account_id, blocked_account_id)) WITHOUT ROWID',
 'CREATE INDEX IF NOT EXISTS group_blocks_blocked ON group_blocks(blocked_account_id)',
 'CREATE TABLE IF NOT EXISTS group_founder_transfers (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, from_account_id TEXT NOT NULL, to_account_id TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID',
 'CREATE INDEX IF NOT EXISTS group_founder_transfers_group ON group_founder_transfers(group_id, status)',
 'CREATE TABLE IF NOT EXISTS group_announcements (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, body TEXT NOT NULL, created_by TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID',
 'CREATE INDEX IF NOT EXISTS group_announcements_group ON group_announcements(group_id, created)',
 "CREATE TABLE IF NOT EXISTS social_daily (account_id TEXT NOT NULL, day TEXT NOT NULL, ms INTEGER NOT NULL, subjects TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (account_id, day)) WITHOUT ROWID",
 'CREATE TABLE IF NOT EXISTS social_spans (account_id TEXT NOT NULL, ended_at INTEGER NOT NULL, started_at INTEGER NOT NULL, parts TEXT NOT NULL, PRIMARY KEY (account_id, ended_at)) WITHOUT ROWID',
 'CREATE TABLE IF NOT EXISTS group_reports (id TEXT PRIMARY KEY, reporter_account_id TEXT NOT NULL, target_kind TEXT NOT NULL, target_id TEXT NOT NULL, group_id TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID',
 'CREATE INDEX IF NOT EXISTS group_reports_status ON group_reports(status, created)',
 'CREATE TABLE IF NOT EXISTS group_report_attempts (account_id TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL) WITHOUT ROWID'
]],['groups-v13',[
 // days: study time of the last seven days by date; week_ms: their sum, which orders Discover.
 "ALTER TABLE groups ADD COLUMN days TEXT NOT NULL DEFAULT '{}'",
 'ALTER TABLE groups ADD COLUMN week_ms INTEGER NOT NULL DEFAULT 0',
 'DROP INDEX IF EXISTS groups_member_count',
 'CREATE INDEX groups_week ON groups(week_ms, member_count, id)',
 "UPDATE groups SET (days,week_ms)=(SELECT json_group_object(day,ms),COALESCE(SUM(ms),0) FROM (SELECT d.day AS day,SUM(d.ms) AS ms FROM group_members m JOIN social_daily d ON d.account_id=m.account_id WHERE m.group_id=groups.id AND d.day>=date('now','+3 hours','-6 days') AND d.day>=date(m.joined-10800,'unixepoch') GROUP BY d.day))"
]],['feedback-v1',[
 // The app's feedback form. The hashed account id and the text only; rows are removed with the account.
 "CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, place TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, created INTEGER NOT NULL) WITHOUT ROWID",
 'CREATE INDEX IF NOT EXISTS feedback_account ON feedback(account_id, created)'
]],['companions-v1',[
 // The companion an account chose; without a row it is the Moon.
 'CREATE TABLE IF NOT EXISTS group_companions (account_id TEXT PRIMARY KEY, kind TEXT NOT NULL) WITHOUT ROWID'
]]]
// The kinds that galaxy.js can draw.
const companionKinds=['moon','earth','saturn','mars','neptune','sun']
async function groupsSchema(db){
 let promise=groupsSchemaCache.get(db)
 if(!promise){
  promise=(async()=>{
   let applied=[]
   try{applied=(await db.prepare('SELECT epoch FROM groups_schema_meta').all()).results.map(row=>row.epoch)}catch{}
   for(const [epoch,steps] of groupMigrations)if(!applied.includes(epoch))try{await db.batch([
    ...steps.map(sql=>db.prepare(sql)),
    db.prepare('INSERT INTO groups_schema_meta(epoch,applied_at) VALUES(?,unixepoch())').bind(epoch)
   ])}catch(error){
    // Another request may have finished the same epoch a moment earlier.
    if(!await db.prepare('SELECT 1 AS n FROM groups_schema_meta WHERE epoch=?').bind(epoch).first())throw error
   }
  })()
  groupsSchemaCache.set(db,promise)
  promise.catch(()=>{if(groupsSchemaCache.get(db)===promise)groupsSchemaCache.delete(db)})
 }
 return promise
}
const query=(db,sql,...binds)=>db.prepare(sql).bind(...binds)
const readAll=async(db,queries)=>(await db.batch(queries)).map(result=>result.results)
const unixNow=()=>Math.floor(Date.now()/1000)
const isId=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/.test(value)
const failedWith=(error,text)=>String(error?.message||error).includes(text)

// A study day runs from 06.00 to 05.59 in Turkey, which keeps a fixed UTC+3:
// that is 03.00 UTC. joinedDay applies the same shift in SQL.
const dayShiftMs=-3*3600000,joinedDay="date(m.joined-10800,'unixepoch')"
const studyDay=ms=>new Date(ms+dayShiftMs).toISOString().slice(0,10)
const addDays=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
const dayStart=day=>Date.parse(day)-dayShiftMs
const isDay=day=>typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))
// First days of the three ranking periods: today, the last 7 and the last 30 days.
const periodStarts=now=>{const day=studyDay(now);return [day,addDays(day,-6),addDays(day,-29)]}

// Zero-width and direction characters could hide or reorder a name.
function cleanText(value,max,lines=false){
 if(typeof value!=='string')return null
 const text=value.normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u00AD\u061C\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,'')
  .replace(lines?/[^\P{Cc}\n]/gu:/\s+|\p{Cc}+/gu,' ').replace(/(\p{M}{2})\p{M}+/gu,'$1').replace(/\n{3,}/g,'\n\n').trim()
 return text.length>max?null:/[\p{L}\p{N}\p{P}\p{S}]/u.test(text)?text:''
}
const cleanNickname=value=>{const name=cleanText(value,24);return name&&!name.includes('@')&&!/firebase:/i.test(name)?name:null}
function groupFields(body){
 const name=cleanText(body.name,40),description=cleanText(body.description??'',8000,true)
 const access={open:['public','open'],approval:['public','approval'],private:['private','open']}[body.access]
 return name&&description!==null&&access?{name,description,visibility:access[0],joinMode:access[1]}:null
}
// Search ignores case and Turkish letters on both sides.
const foldLetters={'İ':'i','ı':'i','Ş':'s','ş':'s','Ğ':'g','ğ':'g','Ü':'u','ü':'u','Ö':'o','ö':'o','Ç':'c','ç':'c','Â':'a','â':'a','Î':'i','î':'i','Û':'u','û':'u'}
const foldText=text=>text.replace(/[^\u0000-\u007F]/g,c=>foldLetters[c]||c).replace(/[A-Z]/g,c=>c.toLowerCase())
const foldedName='lower('+Object.entries(foldLetters).reduce((sql,[from,to])=>'replace('+sql+",'"+from+"','"+to+"')",'name')+')'
const accessColumn="CASE WHEN visibility='private' THEN 'private' ELSE join_mode END AS access"
// The last seven days of a group, oldest first.
const lastDays=json=>{const days=JSON.parse(json),today=studyDay(Date.now());return Array.from({length:7},(_,i)=>days[addDays(today,i-6)]||0)}
const groupCard=row=>({id:row.id,name:row.name,description:row.description,access:row.access,memberCount:row.member_count,days:lastDays(row.days)})

/* Room */
async function roomCall(env,groupId,path,message){
 if(!env.GROUPS)return null
 const init=message&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(message)}
 for(let attempt=0;attempt<2;attempt++)try{
  const response=await env.GROUPS.get(env.GROUPS.idFromName(groupId)).fetch('https://odak.internal'+path,init)
  return response.ok?response.status===204?{}:await response.json():null
 }catch{}
 return null
}
const isLive=(row,now)=>row&&row.status!=='idle'&&now-row.updatedAt<=liveTtlMs
const liveElapsed=(row,now)=>Math.min(maxSessionMs,row.elapsed+(row.status==='studying'?Math.max(0,now-row.updatedAt):0))
// Members hidden from this account: whoever blocked it or was blocked by it.
// CROSS JOIN starts from the few blocks, not from every member of the group.
const hiddenMembers=(db,groupId,accountId)=>query(db,'SELECT m.member_id,MAX(b.mine) AS mine FROM (SELECT blocked_account_id AS other,1 AS mine FROM group_blocks WHERE blocker_account_id=? UNION ALL SELECT blocker_account_id,0 FROM group_blocks WHERE blocked_account_id=?) b CROSS JOIN group_members m ON m.group_id=? AND m.account_id=b.other GROUP BY m.member_id',accountId,accountId,groupId)
// The complete ranking: member id -> [nickname, role, today, 7 days, 30 days, companion].
async function buildBoard(env,db,groupId,starts,version){
 const [day,week,month]=starts
 const rows=(await query(db,'SELECT m.member_id,m.nickname,m.role,COALESCE(SUM(CASE WHEN d.day>=? THEN d.ms END),0) AS day,COALESCE(SUM(CASE WHEN d.day>=? THEN d.ms END),0) AS week,COALESCE(SUM(CASE WHEN d.day>=? THEN d.ms END),0) AS month,c.kind FROM group_members m LEFT JOIN group_companions c ON c.account_id=m.account_id LEFT JOIN social_daily d ON d.account_id=m.account_id AND d.day>=? AND d.day>='+joinedDay+' WHERE m.group_id=? GROUP BY m.group_id,m.account_id',day,week,month,month,groupId).all()).results
 const members=Object.fromEntries(rows.map(row=>[row.member_id,[row.nickname||'Üye',row.role,row.day,row.week,row.month,row.kind||'moon']]))
 if(version)await roomCall(env,groupId,'/board',{version,starts,members})
 return {starts,members}
}

/* Credited time */
// Cuts already credited spans out of a session. A stored span is [start,end,1,lesson],
// or [start,end,0] once it is deleted; the oldest ones carry no lesson.
function cutSpans(parts,known){
 for(const [from,to] of known)parts=parts.flatMap(([a,b,...rest])=>b<=from||a>=to?[[a,b,...rest]]:[[a,Math.max(a,from),...rest],[Math.min(b,to),b,...rest]].filter(([start,end])=>end>start))
 return parts
}
function readSpans(credit,offset,now){
 if(!Array.isArray(credit.parts)||!credit.parts.length||credit.parts.length>100||!Number.isSafeInteger(credit.lesson)||credit.lesson<0||credit.lesson>999)return null
 const parts=[]
 let total=0,last=now-creditAgeMs
 for(const part of credit.parts){
  if(!Array.isArray(part)||!part.every(Number.isSafeInteger))return null
  const a=part[0]+offset,b=part[1]+offset
  if(!(a>=last&&b>a))return null
  parts.push([a,b]);total+=b-a;last=b
 }
 return total<=maxSessionMs&&last<=now+120000?parts:null
}
function spanDays(spans){
 const days=new Map()
 for(let [a,b] of spans)while(a<b){
  const day=studyDay(a),to=Math.min(b,dayStart(addDays(day,1)))
  days.set(day,(days.get(day)||0)+to-a);a=to
 }
 return days
}
const dayPath=day=>'$."'+day+'"'
// Moves the time of some days in or out of a group's total.
function countDays(db,groupId,days,sign){
 const list=[...days],total=list.reduce((sum,[,ms])=>sum+ms,0)
 return query(db,'UPDATE groups SET days=json_set(days'+',?,MAX(0,COALESCE(json_extract(days,?),0)+?)'.repeat(list.length)+'),week_ms=MAX(0,week_ms+?) WHERE id=?',...list.flatMap(([day,ms])=>[dayPath(day),dayPath(day),sign*ms]),sign*total,groupId)
}
// A new member brings the time already studied today, as in the ranking.
const countJoin=(db,groupId,accountId,day)=>query(db,'UPDATE groups SET days=json_set(days,?,COALESCE(json_extract(days,?),0)+d.ms),week_ms=week_ms+d.ms FROM social_daily d WHERE groups.id=? AND d.account_id=? AND d.day=?',dayPath(day),dayPath(day),groupId,accountId,day)
// Whoever leaves takes the own time along.
const countLeave=(db,groupId,member)=>query(db,'UPDATE groups SET (days,week_ms)=(SELECT json_group_object(day,ms),COALESCE(SUM(ms),0) FROM (SELECT e.key AS day,MAX(0,e.value-COALESCE(d.ms,0)) AS ms FROM json_each(groups.days) e LEFT JOIN social_daily d ON d.account_id=? AND d.day=e.key AND d.day>=? WHERE e.key>=?)) WHERE id=?',member.account_id,studyDay(member.joined*1000),periodStarts(Date.now())[1],groupId)
// Midnight drops the oldest day from every total. The first visit to Discover does it for all groups.
const rolledDays=new WeakMap()
async function rollWeeks(db){
 const [today,from]=periodStarts(Date.now()),stamp=Date.parse(today)/86400000
 if(rolledDays.get(db)===today)return
 const last=await query(db,"SELECT applied_at FROM groups_schema_meta WHERE epoch='rolled'").first()
 if(!(last?.applied_at>=stamp))await db.batch([
  query(db,'UPDATE groups SET (days,week_ms)=(SELECT json_group_object(key,value),COALESCE(SUM(value),0) FROM json_each(groups.days) WHERE key>=?) WHERE week_ms>0 AND EXISTS (SELECT 1 FROM json_each(groups.days) WHERE key<?)',from,from),
  query(db,"INSERT OR REPLACE INTO groups_schema_meta(epoch,applied_at) VALUES('rolled',?)",stamp)
 ])
 rolledDays.set(db,today)
}
// Real time counts once per account: a repeated request, a second device or a
// forged session cannot add a minute that is already credited. A session deleted
// from the own history is taken back, but its span stays known (marked with 0),
// so a late copy from another device cannot bring it back.
async function creditSession(db,accountId,groups,credit,offset,now){
 const parts=readSpans(credit,offset,now),remove=credit.remove===true
 if(!parts)return {status:'rejected'}
 const start=parts[0][0],end=parts.at(-1)[1],starts=periodStarts(now),path='$."'+credit.lesson+'"'
 for(let attempt=0;;attempt++){
  const known=(await query(db,'SELECT ended_at,parts FROM social_spans WHERE account_id=? AND ended_at>? AND started_at<?',accountId,start,end).all()).results
  // If another request changes these spans meanwhile, a required column becomes
  // NULL and the whole batch rolls back.
  const steps=[]
  let spans=[]
  if(remove)for(const row of known){
   const all=JSON.parse(row.parts),counted=all.filter(span=>span[2]!==0),kept=cutSpans(counted,parts),gone=cutSpans(counted,kept)
   if(!gone.length)continue
   spans.push(...gone)
   steps.push(query(db,'UPDATE social_spans SET parts=CASE WHEN parts=? THEN ? END WHERE account_id=? AND ended_at=?',row.parts,JSON.stringify([...kept,...all.filter(span=>span[2]===0),...gone.map(([a,b])=>[a,b,0])]),accountId,row.ended_at))
  }else{
   spans=cutSpans(parts,known.flatMap(row=>JSON.parse(row.parts)))
   if(spans.length)steps.push(query(db,'INSERT INTO social_spans(account_id,ended_at,started_at,parts) VALUES(?,?,(SELECT CASE WHEN COUNT(*)=? THEN ? END FROM social_spans WHERE account_id=? AND ended_at>? AND started_at<?),?)',accountId,spans.at(-1)[1],known.length,spans[0][0],accountId,start,end,JSON.stringify(spans.map(([a,b])=>[a,b,1,credit.lesson]))))
  }
  const days=spanDays(spans)
  if(!days.size)return {status:'duplicate'}
  for(const [day,ms] of days)steps.push(remove
   ?query(db,'UPDATE social_daily SET ms=MAX(0,ms-?),subjects=json_set(subjects,?,MAX(0,COALESCE(json_extract(subjects,?),0)-?)) WHERE account_id=? AND day=?',ms,path,path,ms,accountId,day)
   :query(db,'INSERT INTO social_daily(account_id,day,ms,subjects) VALUES(?,?,?,?) ON CONFLICT(account_id,day) DO UPDATE SET ms=ms+excluded.ms,subjects=json_set(subjects,?,COALESCE(json_extract(subjects,?),0)+excluded.ms)',accountId,day,ms,JSON.stringify({[credit.lesson]:ms}),path,path))
  for(const group of groups){
   const joined=studyDay(group.joined*1000),counted=[...days].filter(([day])=>day>=joined&&day>=starts[1])
   if(counted.length)steps.push(countDays(db,group.group_id,counted,remove?-1:1))
  }
  steps.push(query(db,'DELETE FROM social_spans WHERE account_id=? AND ended_at<?',accountId,now-spanKeepMs))
  steps.push(query(db,'SELECT day,ms FROM social_daily WHERE account_id=? AND day>=?',accountId,starts[2]))
  try{
   const daily=(await readAll(db,steps)).at(-1)
   return {status:remove?'removed':'credited',room(group){
    const joined=studyDay(group.joined*1000)
    return {starts,totals:starts.map(from=>daily.reduce((sum,row)=>row.day>=from&&row.day>=joined?sum+row.ms:sum,0))}
   }}
  }catch(error){if(attempt>1||!failedWith(error,'NOT NULL'))throw error}
 }
}
// One request per timer event. The rooms fan it out to open screens, so the
// cost does not grow with the member count. Starting a session opens the group
// screen, so the same answer can bring that room along.
async function timerEvent({env,db,accountId,body}){
 const {status,credit}=body
 if(!['studying','break','idle'].includes(status)||credit!=null&&typeof credit!=='object')return json({},400)
 const now=Date.now(),skew=Number.isSafeInteger(body.now)?now-body.now:0
 const groups=(await query(db,'SELECT group_id,member_id,joined FROM group_members WHERE account_id=? ORDER BY joined DESC',accountId).all()).results
 const result=credit&&groups.length?await creditSession(db,accountId,groups,credit,Math.abs(skew)>120000?skew:0,now):null
 const live={status,elapsed:Number.isSafeInteger(body.elapsed)?Math.min(Math.max(body.elapsed,0),maxSessionMs):0,lesson:Number.isSafeInteger(body.lesson)?body.lesson:null,updatedAt:now}
 await Promise.all(groups.map(group=>roomCall(env,group.group_id,'/presence',{member:group.member_id,...live,...result?.room?.(group)})))
 const open=body.open&&(groups.find(group=>group.group_id===body.open)||groups[0]),room=open?await readRoom({env,db,accountId,groupId:open.group_id}):null
 return json({groups:groups.length,credit:result?.status??null,...(room?{room}:{})})
}

/* Membership */
async function addMember(env,db,groupId,accountId,nickname,limitError){
 const memberId=crypto.randomUUID(),now=Date.now(),starts=periodStarts(now)
 try{
  // Read from the group row, so nobody joins a group deleted a moment ago.
  const [added,,today,,[mate]]=await readAll(db,[
   query(db,"INSERT INTO group_members(group_id,account_id,member_id,role,joined,nickname) SELECT id,?,?,'member',?,? FROM groups WHERE id=? RETURNING member_id",accountId,memberId,Math.floor(now/1000),nickname,groupId),
   query(db,'DELETE FROM group_join_requests WHERE group_id=? AND account_id=?',groupId,accountId),
   query(db,'SELECT ms FROM social_daily WHERE account_id=? AND day=?',accountId,starts[0]),
   countJoin(db,groupId,accountId,starts[0]),
   query(db,'SELECT kind FROM group_companions WHERE account_id=?',accountId)
  ])
  if(!added.length)return json({},404)
  const ms=today[0]?.ms||0
  await roomCall(env,groupId,'/member',{member:memberId,nickname,role:'member',companion:mate?.kind,starts,totals:[ms,ms,ms]})
 }catch(error){
  if(failedWith(error,'group_limit'))return json({error:limitError},409)
  // Two approvals or a repeated tap: the account is already in the group.
  if(!await query(db,'SELECT 1 AS n FROM group_members WHERE group_id=? AND account_id=?',groupId,accountId).first())throw error
 }
 return json({status:'member'})
}
async function removeMember(env,db,groupId,member,...extra){
 await db.batch([
  countLeave(db,groupId,member),
  query(db,'DELETE FROM group_members WHERE group_id=? AND account_id=?',groupId,member.account_id),
  query(db,'DELETE FROM group_founder_transfers WHERE group_id=? AND to_account_id=?',groupId,member.account_id),
  ...extra
 ])
 await roomCall(env,groupId,'/kick',{member:member.member_id})
}
async function makeFounder(env,db,groupId,from,to){
 await db.batch([
  query(db,"UPDATE group_members SET role='member' WHERE group_id=? AND role='founder'",groupId),
  query(db,"UPDATE group_members SET role='founder' WHERE group_id=? AND account_id=?",groupId,to.account_id),
  query(db,'UPDATE groups SET founder_account_id=? WHERE id=?',to.account_id,groupId),
  query(db,'DELETE FROM group_founder_transfers WHERE group_id=?',groupId)
 ])
 await roomCall(env,groupId,'/member',{member:from,role:'member'})
 await roomCall(env,groupId,'/member',{member:to.member_id,role:'founder'})
}
async function closeGroup(env,db,groupId){
 // The group row goes first, so the member trigger has nothing left to count.
 await db.batch([query(db,'DELETE FROM groups WHERE id=?',groupId),...['group_members','group_join_requests','group_invites','group_founder_transfers','group_announcements'].map(table=>query(db,'DELETE FROM '+table+' WHERE group_id=?',groupId))])
 await roomCall(env,groupId,'/close',{})
}
// A deleted account leaves its groups. A group without its founder passes to the
// person already offered, the oldest manager or the oldest member.
async function purgeAccountGroups(env,accountId){
 const db=env.DB
 await groupsSchema(db)
 const groups=(await query(db,'SELECT group_id,account_id,member_id,role,joined FROM group_members WHERE account_id=?',accountId).all()).results
 for(const own of groups){
  if(own.role==='founder'){
   const heir=await query(db,"SELECT m.account_id,m.member_id FROM group_members m LEFT JOIN group_founder_transfers t ON t.group_id=m.group_id AND t.to_account_id=m.account_id WHERE m.group_id=? AND m.account_id<>? ORDER BY t.id IS NULL,m.role<>'admin',m.joined LIMIT 1",own.group_id,accountId).first()
   if(!heir){await closeGroup(env,db,own.group_id);continue}
   await makeFounder(env,db,own.group_id,own.member_id,heir)
  }
  await removeMember(env,db,own.group_id,own)
 }
 await db.batch([
  query(db,'DELETE FROM group_blocks WHERE blocker_account_id=? OR blocked_account_id=?',accountId,accountId),
  query(db,"UPDATE group_announcements SET created_by='' WHERE created_by=?",accountId),
  ...['group_join_requests','group_invite_attempts','group_report_attempts','social_spans','social_daily','group_companions'].map(table=>query(db,'DELETE FROM '+table+' WHERE account_id=?',accountId)),
  query(db,'DELETE FROM group_reports WHERE reporter_account_id=?',accountId),
  query(db,'DELETE FROM feedback WHERE account_id=?',accountId)
 ])
}

/* Invites and limits */
const attemptWindowSec=900,maxAttempts=8,reportRetainSec=90*86400
async function tooMany(db,table,accountId){
 const row=await query(db,'SELECT window_start,attempts FROM '+table+' WHERE account_id=?',accountId).first()
 return !!row&&row.attempts>=maxAttempts&&unixNow()-row.window_start<attemptWindowSec
}
function countAttempt(db,table,accountId){
 const now=unixNow(),since=now-attemptWindowSec
 return query(db,'INSERT INTO '+table+'(account_id,window_start,attempts) VALUES(?,?,1) ON CONFLICT(account_id) DO UPDATE SET attempts=CASE WHEN window_start<=? THEN 1 ELSE attempts+1 END,window_start=CASE WHEN window_start<=? THEN ? ELSE window_start END',accountId,now,since,since,now).run()
}
// The code follows from the server key, the group and its creation time. Managers
// can reopen it on any device while D1 holds nothing but its hash.
const inviteLetters='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
async function inviteCode(env,groupId,created){
 const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:utf.encode('odak-invite-v2'),info:utf.encode(groupId)},await masterKey(env,activeKeyVersion(env)),{name:'HMAC',hash:'SHA-256',length:256},false,['sign'])
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,utf.encode(String(created)))).slice(0,8),n=>inviteLetters[n%32]).join('')
}
const inviteHash=code=>sha256('odak-invite-v2:'+code.toUpperCase().replace(/[^0-9A-Z]/g,''))
// Returns the invited group id, or an error response. Only wrong codes count.
async function openInvite(db,accountId,code){
 if(await tooMany(db,'group_invite_attempts',accountId))return {error:json({error:'invite_limited'},429)}
 const row=typeof code==='string'&&code.length<=64&&await query(db,'SELECT group_id FROM group_invites WHERE token_hash=?',await inviteHash(code)).first()
 if(row)return {groupId:row.group_id}
 await countAttempt(db,'group_invite_attempts',accountId)
 return {error:json({error:'invite_invalid'},403)}
}

/* Everything on a group's page. Open and approval groups can be visited by anyone
   signed in; announcements, applications and offers stay with the members. */
async function readRoom({env,db,accountId,groupId,period:asked,limit:wanted}){
 const period=Math.max(0,['day','week','month'].indexOf(asked)),limit=Number.isSafeInteger(wanted)?Math.min(Math.max(wanted,1),500):roomPage
 const now=Date.now(),starts=periodStarts(now)
 const [room,[[group],hiddenRows,[offer],news,requests]]=await Promise.all([roomCall(env,groupId,'/live?board=1'),readAll(db,[
  query(db,"SELECT g.name,g.description,g.member_count,g.days,"+accessColumn+",m.member_id,m.role,CASE WHEN m.member_id IS NULL THEN EXISTS (SELECT 1 FROM group_join_requests r WHERE r.group_id=g.id AND r.account_id=? AND r.status<>'kicked') END AS asked FROM groups g LEFT JOIN group_members m ON m.group_id=g.id AND m.account_id=? WHERE g.id=?",accountId,accountId,groupId),
  hiddenMembers(db,groupId,accountId),
  query(db,'SELECT from_account_id,to_account_id FROM group_founder_transfers WHERE group_id=?',groupId),
  query(db,'SELECT id,body,created FROM group_announcements WHERE group_id=? ORDER BY created DESC LIMIT 8',groupId),
  query(db,"SELECT r.id,r.nickname FROM group_members m JOIN group_join_requests r ON r.group_id=m.group_id AND r.status<>'kicked' WHERE m.group_id=? AND m.account_id=? AND m.role<>'member' ORDER BY r.created LIMIT 50",groupId,accountId)
 ])])
 const mine=!!group?.member_id
 if(!group||!mine&&group.access==='private')return null
 // The room keeps today's ranking. A missing or incomplete copy is read from D1 once.
 let board=room?.board
 if(board?.starts.join()!==starts.join()||mine&&!board.members[group.member_id]||Object.keys(board.members).length!==group.member_count)board=await buildBoard(env,db,groupId,starts,room?.version)
 const hidden=new Map(hiddenRows.map(row=>[row.member_id,!!row.mine])),midnight=period?0:dayStart(starts[0])
 const all=Object.entries(board.members).map(([memberId,[nickname,role,day,week,month,companion='moon']])=>{
  if(hidden.has(memberId))return {memberId,blocked:true,blockedByMe:hidden.get(memberId)}
  const row=room?.presence[memberId],live=isLive(row,now)?row:null
  return {memberId,nickname,role,companion,status:live?.status||'idle',totals:[day,week,month],live:live&&{elapsed:liveElapsed(live,now),lesson:live.lesson}}
 })
 const score=member=>member.blocked?-1:member.totals[period]+Math.min(member.live?.elapsed||0,now-midnight)
 all.sort((a,b)=>score(b)-score(a)||(a.memberId<b.memberId?-1:1))
 all.forEach((member,i)=>{member.rank=i+1})
 const members=all.slice(0,limit),self=mine&&all.find(member=>member.memberId===group.member_id)
 if(self?.rank>limit)members.push(self)
 // Whoever studies now is on the page even far down the ranking.
 for(const member of all.filter(member=>member.live).slice(0,40))if(!members.includes(member))members.push(member)
 return {
  group:{id:groupId,name:group.name,description:group.description,access:group.access,memberCount:group.member_count,days:lastDays(group.days)},
  me:mine?{memberId:group.member_id,role:group.role}:{memberId:null,role:null,asked:!!group.asked},period:['day','week','month'][period],members,total:all.length,
  studyingCount:all.filter(member=>member.status==='studying').length,
  announcements:mine?news:[],requests:requests.map(row=>({requestId:row.id,nickname:row.nickname})),round:room?.round||null,
  transfer:mine&&offer?{mine:offer.to_account_id===accountId,offered:offer.from_account_id===accountId}:null,version:room?.version
 }
}

/* Actions. Each one checks membership and role on the server. */
const inGroup=(role,run)=>async context=>{
 const {db,accountId,body:{groupId}}=context
 if(!isId(groupId))return json({},400)
 const me=await query(db,'SELECT account_id,member_id,role,joined FROM group_members WHERE group_id=? AND account_id=?',groupId,accountId).first()
 if(!me||!groupRoles[role].includes(me.role))return json({},403)
 return run({...context,groupId,me})
}
const onMember=(role,run)=>inGroup(role,async context=>{
 const {db,groupId,accountId,body:{memberId}}=context
 const target=isId(memberId)&&await query(db,'SELECT account_id,member_id,role,joined FROM group_members WHERE group_id=? AND member_id=?',groupId,memberId).first()
 if(!target)return json({},404)
 return target.account_id===accountId?json({},403):run({...context,target})
})
const changed=({env,groupId,me})=>roomCall(env,groupId,'/changed',{by:me.member_id})
const groupActions={
 timer:timerEvent,
 async list({env,db,accountId}){
  const [groups,pending,[own]]=await readAll(db,[
   query(db,"SELECT g.id,g.name,g.member_count,g.days,m.member_id,CASE WHEN m.role<>'member' THEN (SELECT COUNT(*) FROM group_join_requests r WHERE r.group_id=g.id AND r.status<>'kicked') ELSE 0 END AS requests FROM group_members m JOIN groups g ON g.id=m.group_id WHERE m.account_id=? ORDER BY m.joined",accountId),
   query(db,"SELECT g.id,g.name,g.member_count,g.days FROM group_join_requests r JOIN groups g ON g.id=r.group_id WHERE r.account_id=? AND r.status<>'kicked' ORDER BY r.created",accountId),
   query(db,'SELECT kind FROM group_companions WHERE account_id=?',accountId)
  ])
  const card=row=>({id:row.id,name:row.name,memberCount:row.member_count,days:lastDays(row.days)}),today=periodStarts(Date.now())[0]
  const cards=await Promise.all(groups.map(async row=>{
   // The cover shows who studies now, the own session first, then the longest ones.
   const now=Date.now(),presence=(await roomCall(env,row.id,'/live'))?.presence||{}
   const live=Object.entries(presence).filter(([,other])=>isLive(other,now)).map(([memberId,other])=>[memberId,liveElapsed(other,now)])
   const studying=live.filter(([memberId])=>presence[memberId].status==='studying').sort((a,b)=>(b[0]===row.member_id)-(a[0]===row.member_id)||b[1]-a[1])
   // liveMs serves pages still open from 9.0.
   return {...card(row),memberId:row.member_id,requests:row.requests,studyingCount:studying.length,studying:studying.slice(0,6),liveMs:live.reduce((sum,[,ms])=>sum+ms,0)}
  }))
  // A companion shows the whole day: the finished sessions of today and the part of the open one after six in the morning.
  const shown=cards.flatMap(group=>group.studying.map(([memberId])=>memberId))
  const done=new Map(shown.length?(await query(db,'SELECT m.member_id,d.ms,c.kind FROM group_members m LEFT JOIN social_daily d ON d.account_id=m.account_id AND d.day=? LEFT JOIN group_companions c ON c.account_id=m.account_id WHERE m.member_id IN ('+shown.map(()=>'?').join()+')',today,...shown).all()).results.map(row=>[row.member_id,row]):[])
  const since=Date.now()-dayStart(today)
  for(const group of cards)group.studying=group.studying.map(([memberId,ms])=>[memberId,(done.get(memberId)?.ms||0)+Math.min(ms,since),done.get(memberId)?.kind||'moon']).sort((a,b)=>(b[0]===group.memberId)-(a[0]===group.memberId)||b[1]-a[1])
  return json({groups:cards,pending:pending.map(card),companion:own?.kind||'moon'})
 },
 async get({env,db,accountId,body}){
  if(!isId(body.groupId))return json({},400)
  const room=await readRoom({env,db,accountId,groupId:body.groupId,period:body.period,limit:body.limit})
  return room?json(room):json({},403)
 },
 // Ordered by the study time of the last seven days.
 async discover({db,body}){
  const search=foldText(cleanText(body.q??'',40)||''),page=Number.isSafeInteger(body.page)&&body.page>0?body.page:1,size=20
  await rollWeeks(db)
  const rows=(await query(db,'SELECT id,name,'+accessColumn+",CASE WHEN visibility='private' THEN '' ELSE substr(description,1,600) END AS description,member_count,days FROM groups WHERE instr("+foldedName+',?)>0 ORDER BY week_ms DESC,member_count DESC,id DESC LIMIT ? OFFSET ?',search,size+1,(page-1)*size).all()).results
  return json({groups:rows.slice(0,size).map(groupCard),page,hasMore:rows.length>size})
 },
 // The app chooses the id, so repeating the request cannot create a second group.
 async create({db,accountId,body}){
  const fields=groupFields(body),nickname=cleanNickname(body.nickname),now=unixNow()
  if(!nickname)return json({error:'nickname'},400)
  if(!fields||!isId(body.groupId))return json({},400)
  try{await db.batch([
   query(db,'INSERT INTO groups(id,name,description,visibility,join_mode,capacity,member_count,founder_account_id,created,updated) VALUES(?,?,?,?,?,0,0,?,?,?)',body.groupId,fields.name,fields.description,fields.visibility,fields.joinMode,accountId,now,now),
   query(db,"INSERT INTO group_members(group_id,account_id,member_id,role,joined,nickname) VALUES(?,?,?,'founder',?,?)",body.groupId,accountId,crypto.randomUUID(),now,nickname),
   countJoin(db,body.groupId,accountId,studyDay(now*1000))
  ])}catch(error){
   if(failedWith(error,'group_limit'))return json({error:'group_limit'},409)
   if(!failedWith(error,'UNIQUE'))throw error
   if(!await query(db,'SELECT 1 AS n FROM group_members WHERE group_id=? AND account_id=?',body.groupId,accountId).first())return json({},409)
  }
  return json({groupId:body.groupId})
 },
 async join({env,db,accountId,body}){
  const {groupId}=body,nickname=cleanNickname(body.nickname)
  if(!isId(groupId))return json({},400)
  if(!nickname)return json({error:'nickname'},400)
  const group=await query(db,'SELECT '+accessColumn+',m.member_id,r.status FROM groups g LEFT JOIN group_members m ON m.group_id=g.id AND m.account_id=? LEFT JOIN group_join_requests r ON r.group_id=g.id AND r.account_id=? WHERE g.id=?',accountId,accountId,groupId).first()
  if(!group)return json({},404)
  if(group.member_id)return json({status:'member'})
  if(group.access==='private'){
   if(!body.inviteCode)return json({error:'invite_required'},403)
   const invite=await openInvite(db,accountId,body.inviteCode)
   if(invite.error)return invite.error
   if(invite.groupId!==groupId)return json({error:'invite_invalid'},403)
  }
  // Whoever was removed or refused returns only with a manager's approval.
  const again=['kicked','retry'].includes(group.status)
  if(group.access==='approval'||again){
   await query(db,'INSERT INTO group_join_requests(id,group_id,account_id,status,created,nickname) VALUES(?,?,?,?,?,?) ON CONFLICT(group_id,account_id) DO UPDATE SET status=excluded.status,created=excluded.created,nickname=excluded.nickname',crypto.randomUUID(),groupId,accountId,again?'retry':'pending',unixNow(),nickname).run()
   await roomCall(env,groupId,'/changed',{})
   return json({status:'pending'})
  }
  return addMember(env,db,groupId,accountId,nickname,'group_limit')
 },
 async withdraw({env,db,accountId,body}){
  if(!isId(body.groupId))return json({},400)
  const results=await db.batch([
   query(db,"UPDATE group_join_requests SET status='kicked' WHERE group_id=? AND account_id=? AND status='retry'",body.groupId,accountId),
   query(db,"DELETE FROM group_join_requests WHERE group_id=? AND account_id=? AND status='pending'",body.groupId,accountId)
  ])
  if(results.some(result=>result.meta.changes))await roomCall(env,body.groupId,'/changed',{})
  return json({ok:true})
 },
 async resolveInvite({db,accountId,body}){
  const invite=await openInvite(db,accountId,body.inviteCode)
  if(invite.error)return invite.error
  return json({group:groupCard(await query(db,'SELECT id,name,description,'+accessColumn+',member_count,days FROM groups WHERE id=?',invite.groupId).first())})
 },
 approve:inGroup('staff',async({env,db,groupId,body})=>{
  const request=isId(body.requestId)&&await query(db,"SELECT account_id,nickname FROM group_join_requests WHERE id=? AND group_id=? AND status<>'kicked'",body.requestId,groupId).first()
  if(!request)return json({},404)
  return addMember(env,db,groupId,request.account_id,request.nickname,'member_limit')
 }),
 reject:inGroup('staff',async context=>{
  if(!isId(context.body.requestId))return json({},400)
  await query(context.db,"UPDATE group_join_requests SET status='kicked' WHERE id=? AND group_id=?",context.body.requestId,context.groupId).run()
  await changed(context)
  return json({ok:true})
 }),
 invite:inGroup('staff',async({env,db,groupId,body})=>{
  const row=await query(db,'SELECT token_hash,created FROM group_invites WHERE group_id=?',groupId).first()
  let created=row?.created||0,code=row?await inviteCode(env,groupId,created):''
  if(!row||body.renew===true||await inviteHash(code)!==row.token_hash){
   created=Math.max(unixNow(),created+1);code=await inviteCode(env,groupId,created)
   await query(db,'INSERT OR REPLACE INTO group_invites(group_id,token_hash,created) VALUES(?,?,?)',groupId,await inviteHash(code),created).run()
  }
  return json({code})
 }),
 updateGroup:inGroup('founder',async context=>{
  const {db,groupId,body}=context,fields=groupFields(body)
  if(!fields)return json({},400)
  await query(db,'UPDATE groups SET name=?,description=?,visibility=?,join_mode=?,updated=? WHERE id=?',fields.name,fields.description,fields.visibility,fields.joinMode,unixNow(),groupId).run()
  await changed(context)
  return json({ok:true})
 }),
 deleteGroup:inGroup('founder',async({env,db,groupId})=>{await closeGroup(env,db,groupId);return json({ok:true})}),
 leave:inGroup('member',async({env,db,groupId,me})=>{
  if(me.role==='founder')return json({error:'founder_must_transfer'},409)
  await removeMember(env,db,groupId,me)
  return json({ok:true})
 }),
 setNickname:inGroup('member',async({env,db,groupId,me,body})=>{
  const nickname=cleanNickname(body.nickname)
  if(!nickname)return json({error:'nickname'},400)
  await query(db,'UPDATE group_members SET nickname=? WHERE group_id=? AND account_id=?',nickname,groupId,me.account_id).run()
  await roomCall(env,groupId,'/member',{member:me.member_id,nickname})
  return json({ok:true})
 }),
 // One companion for the account; it stands for it in every group.
 async companion({env,db,accountId,body:{kind}}){
  if(!companionKinds.includes(kind))return json({},400)
  const [groups]=await readAll(db,[
   query(db,'SELECT group_id,member_id FROM group_members WHERE account_id=?',accountId),
   query(db,'INSERT INTO group_companions(account_id,kind) VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET kind=excluded.kind',accountId,kind)
  ])
  await Promise.all(groups.map(group=>roomCall(env,group.group_id,'/member',{member:group.member_id,companion:kind})))
  return json({ok:true})
 },
 async memberProfile({db,accountId,body}){
  const length=isDay(body.from)&&isDay(body.to)?Date.parse(body.to)-Date.parse(body.from):-1
  if(!isId(body.groupId)||!isId(body.memberId)||!(length>=0&&length<31*86400000))return json({},400)
  const target=await query(db,"SELECT m.account_id,m.joined FROM group_members m JOIN groups g ON g.id=m.group_id LEFT JOIN group_members v ON v.group_id=m.group_id AND v.account_id=? WHERE m.member_id=? AND m.group_id=? AND (v.member_id IS NOT NULL OR g.visibility<>'private') AND NOT EXISTS (SELECT 1 FROM group_blocks WHERE blocker_account_id=? AND blocked_account_id=m.account_id OR blocker_account_id=m.account_id AND blocked_account_id=?)",accountId,body.memberId,body.groupId,accountId,accountId).first()
  if(!target)return json({},403)
  // The days of one week or month since the member joined, and the sessions behind them.
  const from=[body.from,studyDay(target.joined*1000)].sort()[1],start=dayStart(from),end=dayStart(addDays(body.to,1))
  const [days,spans]=await readAll(db,[
   query(db,'SELECT day,ms,subjects FROM social_daily WHERE account_id=? AND day>=? AND day<=? ORDER BY day',target.account_id,from,body.to),
   query(db,'SELECT parts FROM social_spans WHERE account_id=? AND ended_at>? AND started_at<? ORDER BY ended_at',target.account_id,start,end)
  ])
  return json({days:days.map(row=>({...row,subjects:JSON.parse(row.subjects)})),sessions:spans.map(row=>JSON.parse(row.parts).filter(([a,b,kept])=>kept!==0&&b>start&&a<end).map(([a,b,,lesson])=>[Math.max(a,start),Math.min(b,end),lesson??null])).filter(parts=>parts.length)})
 },
 kick:onMember('staff',async({env,db,groupId,me,target})=>{
  if(target.role==='founder'||me.role==='admin'&&target.role!=='member')return json({},403)
  await removeMember(env,db,groupId,target,query(db,"INSERT INTO group_join_requests(id,group_id,account_id,status,created,nickname) VALUES(?,?,?,'kicked',?,'') ON CONFLICT(group_id,account_id) DO UPDATE SET status='kicked'",crypto.randomUUID(),groupId,target.account_id,unixNow()))
  return json({ok:true})
 }),
 setRole:onMember('founder',async({env,db,groupId,target,body})=>{
  if(!['admin','member'].includes(body.role))return json({},400)
  await query(db,'UPDATE group_members SET role=? WHERE group_id=? AND account_id=?',body.role,groupId,target.account_id).run()
  await roomCall(env,groupId,'/member',{member:target.member_id,role:body.role})
  return json({ok:true})
 }),
 transferOffer:onMember('founder',async context=>{
  const {db,groupId,accountId,target}=context,now=unixNow()
  await db.batch([
   query(db,'DELETE FROM group_founder_transfers WHERE group_id=?',groupId),
   query(db,"INSERT INTO group_founder_transfers(id,group_id,from_account_id,to_account_id,status,created,updated) VALUES(?,?,?,?,'pending',?,?)",crypto.randomUUID(),groupId,accountId,target.account_id,now,now)
  ])
  await changed(context)
  return json({ok:true})
 }),
 transferCancel:inGroup('founder',async context=>{
  await query(context.db,'DELETE FROM group_founder_transfers WHERE group_id=?',context.groupId).run()
  await changed(context)
  return json({ok:true})
 }),
 transferAccept:inGroup('member',async({env,db,groupId,me})=>{
  const from=await query(db,"SELECT m.member_id FROM group_founder_transfers t JOIN group_members m ON m.group_id=t.group_id AND m.role='founder' WHERE t.group_id=? AND t.to_account_id=?",groupId,me.account_id).first()
  if(!from)return json({},403)
  await makeFounder(env,db,groupId,from.member_id,me)
  return json({ok:true})
 }),
 // A short greeting between members. It lives only on the open screens.
 cheer:inGroup('member',async({env,groupId,me,body:{memberId,kind}})=>{
  if(!isId(memberId)||memberId===me.member_id||![0,1].includes(kind))return json({},400)
  return await roomCall(env,groupId,'/cheer',{member:me.member_id,to:memberId,kind})?json({}):json({},429)
 }),
 // A shared round: one opens it, the others join, the opener starts it. It lives in the room.
 round:inGroup('member',async({env,groupId,me,body:{minutes,start}})=>{
  if(![0,25,50,75].includes(minutes))return json({},400)
  const answer=await roomCall(env,groupId,'/round',{member:me.member_id,minutes,start:start===true})
  return answer?json({round:answer.round}):json({},503)
 }),
 announceSet:inGroup('staff',async context=>{
  const {db,groupId,accountId,body}=context,text=cleanText(body.body,280,true),now=unixNow()
  if(!text||body.id!=null&&!isId(body.id))return json({},400)
  const saved=await (body.id
   ?query(db,'UPDATE group_announcements SET body=?,updated=? WHERE id=? AND group_id=?',text,now,body.id,groupId)
   :query(db,'INSERT INTO group_announcements(id,group_id,body,created_by,created,updated) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM group_announcements WHERE group_id=?)<8',crypto.randomUUID(),groupId,text,accountId,now,now,groupId)).run()
  if(!saved.meta.changes)return body.id?json({},404):json({error:'announce_limit'},409)
  await changed(context)
  return json({ok:true})
 }),
 announceDelete:inGroup('staff',async context=>{
  if(!isId(context.body.id))return json({},400)
  await query(context.db,'DELETE FROM group_announcements WHERE id=? AND group_id=?',context.body.id,context.groupId).run()
  await changed(context)
  return json({ok:true})
 }),
 // Both screens reconnect, so neither receives the other's live changes.
 block:onMember('member',async({env,db,groupId,accountId,me,target})=>{
  await query(db,'INSERT OR IGNORE INTO group_blocks(blocker_account_id,blocked_account_id,created) VALUES(?,?,?)',accountId,target.account_id,unixNow()).run()
  await roomCall(env,groupId,'/reconnect',{members:[me.member_id,target.member_id]})
  return json({ok:true})
 }),
 unblock:onMember('member',async({env,db,groupId,accountId,me,target})=>{
  await query(db,'DELETE FROM group_blocks WHERE blocker_account_id=? AND blocked_account_id=?',accountId,target.account_id).run()
  await roomCall(env,groupId,'/reconnect',{members:[me.member_id,target.member_id]})
  return json({ok:true})
 }),
 // A visitor can report what a visitor can see.
 async report({db,accountId,body}){
  const {groupId,kind}=body,reason=cleanText(body.reason,160),now=unixNow()
  const targetId={group:groupId,member:body.memberId,announcement:body.announcementId}[kind]
  const group=isId(groupId)&&await query(db,'SELECT '+accessColumn+',m.member_id FROM groups g LEFT JOIN group_members m ON m.group_id=g.id AND m.account_id=? WHERE g.id=?',accountId,groupId).first()
  if(!group||!group.member_id&&(kind==='announcement'||kind==='member'&&group.access==='private'))return json({},403)
  if(!reason||!isId(targetId)||targetId===group.member_id)return json({},400)
  if(kind!=='group'&&!await query(db,kind==='member'?'SELECT 1 AS n FROM group_members WHERE group_id=? AND member_id=?':'SELECT 1 AS n FROM group_announcements WHERE group_id=? AND id=?',groupId,targetId).first())return json({},404)
  if(await tooMany(db,'group_report_attempts',accountId))return json({error:'report_limited'},429)
  await countAttempt(db,'group_report_attempts',accountId)
  await db.batch([
   query(db,"DELETE FROM group_reports WHERE status IN ('open','reviewing','closed') AND created<?",now-reportRetainSec),
   query(db,"INSERT INTO group_reports(id,reporter_account_id,target_kind,target_id,group_id,reason,status,created,updated) SELECT ?,?,?,?,?,?,'open',?,? WHERE NOT EXISTS (SELECT 1 FROM group_reports WHERE reporter_account_id=? AND target_id=? AND status IN ('open','reviewing'))",crypto.randomUUID(),accountId,kind,targetId,groupId,reason,now,now,accountId,targetId)
  ])
  return json({ok:true})
 },
 async reportList({env,db,accountId}){
  if(!isReviewer(env,accountId))return json({},403)
  const rows=(await db.prepare("SELECT id,target_kind AS kind,target_id AS targetId,group_id AS groupId,reason,status,created FROM group_reports WHERE status IN ('open','reviewing') ORDER BY created LIMIT 40").all()).results
  return json({reports:rows})
 },
 async reportReview({env,db,accountId,body}){
  if(!isReviewer(env,accountId))return json({},403)
  if(!isId(body.id)||!['reviewing','closed'].includes(body.status))return json({},400)
  const saved=await query(db,'UPDATE group_reports SET status=?,updated=? WHERE id=?',body.status,unixNow(),body.id).run()
  return json({},saved.meta.changes?200:404)
 }
}
// Account ids allowed to review reports; set on the server, never in the app.
const isReviewer=(env,accountId)=>String(env.ODAK_GROUP_REVIEWERS||'').split(',').some(id=>id.trim()===accountId)

async function groupsAuth(r,env,deps){
 const u=new URL(r.url),origin=r.headers.get('origin')
 if((origin&&origin!==u.origin)||(r.headers.has('sec-fetch-site')&&r.headers.get('sec-fetch-site')!=='same-origin'))return {error:json({},403)}
 const authHeader=r.headers.get('authorization')||''
 if(!authHeader.startsWith('Bearer '))return {error:json({},403)}
 return groupsAccount(authHeader.slice(7).trim(),env,deps)
}
async function groupsAccount(token,env,deps){
 if(!env.FIREBASE_PROJECT_ID)return {error:json({error:'firebase_not_configured'},503)}
 let claims
 try{claims=await verifyFirebaseToken(token,env.FIREBASE_PROJECT_ID,deps)}
 catch{return {error:json({error:'auth_unavailable'},503)}}
 if(!claims||claims.exp<=Math.floor((deps.now?deps.now():Date.now())/1000))return {error:json({error:'invalid_token'},401)}
 if(claims.email_verified!==true)return {error:json({error:'email_not_verified'},403)}
 if(claims.auth_time<await storageEpoch(env.DB))return {error:json({error:'reauth_required'},401)}
 try{await vaultReady(env)}catch{return {error:json({error:'storage_unavailable'},503)}}
 await groupsSchema(env.DB)
 return {accountId:await sha256('firebase:'+claims.sub),expires:claims.exp}
}
async function groupsApi(r,env,deps){
 if(r.method!=='POST')return json({},405)
 if(r.headers.get('content-type')!=='application/json')return json({},403)
 const {accountId,error}=await groupsAuth(r,env,deps)
 if(error)return error
 let body
 try{body=await readLimited(r,maxGroupBody)}catch(e){return json({},e instanceof RangeError?413:400)}
 if(typeof body?.action!=='string'||!Object.hasOwn(groupActions,body.action))return json({},400)
 return groupActions[body.action]({env,db:env.DB,accountId,body})
}
// The feedback form: plain text the student writes, five a day per account.
const maxFeedbackBody=3000,maxFeedbackPerDay=5,feedbackWindowSec=86400
async function feedbackApi(r,env,deps){
 if(r.method!=='POST')return json({},405)
 if(r.headers.get('content-type')!=='application/json')return json({},403)
 const {accountId,error}=await groupsAuth(r,env,deps)
 if(error)return error
 let body
 try{body=await readLimited(r,maxFeedbackBody)}catch(e){return json({},e instanceof RangeError?413:400)}
 const text=cleanText(body?.text,1000,true),place=cleanText(body?.place,40)||''
 if(!text||text.length<3)return json({error:'feedback_invalid'},400)
 await groupsSchema(env.DB)
 const recent=await query(env.DB,'SELECT COUNT(*) AS n FROM feedback WHERE account_id=? AND created>?',accountId,unixNow()-feedbackWindowSec).first()
 if(recent.n>=maxFeedbackPerDay)return json({error:'feedback_limited'},429)
 await query(env.DB,'INSERT INTO feedback(id,account_id,place,body,created) VALUES(?,?,?,?,?)',crypto.randomUUID(),accountId,place,text,unixNow()).run()
 return json({ok:true})
}
async function groupsSocket(r,env,deps){
 const u=new URL(r.url),groupId=u.searchParams.get('group')
 if(r.method!=='GET'||r.headers.get('upgrade')?.toLowerCase()!=='websocket')return json({},426)
 if(r.headers.get('origin')!==u.origin)return json({},403)
 if(!isId(groupId)||[...u.searchParams].length!==1)return json({},400)
 // As in the personal connection, the token travels only in the subprotocol.
 const protocols=(r.headers.get('sec-websocket-protocol')||'').split(',').map(x=>x.trim())
 if(protocols.length!==2||protocols[0]!==groupsProtocol||!protocols[1]||protocols[1].length>8192)return json({},403)
 if(!env.GROUPS)return json({},503)
 const {accountId,expires,error}=await groupsAccount(protocols[1],env,deps)
 if(error)return error
 const [[group],hidden]=await readAll(env.DB,[query(env.DB,'SELECT '+accessColumn+',m.member_id FROM groups g LEFT JOIN group_members m ON m.group_id=g.id AND m.account_id=? WHERE g.id=?',accountId,groupId),hiddenMembers(env.DB,groupId,accountId)])
 if(!group||!group.member_id&&group.access==='private')return json({},403)
 const response=await env.GROUPS.get(env.GROUPS.idFromName(groupId)).fetch('https://odak.internal/subscribe',{headers:{
  // A visitor has no member id; a part of the hashed account id stands in for it.
  Upgrade:'websocket','Sec-WebSocket-Protocol':groupsProtocol,'X-Odak-Member':group.member_id||accountId.slice(0,36),'X-Odak-Expires':String(expires),
  'X-Odak-Hidden':hidden.slice(0,300).map(row=>row.member_id).join(',')
 }})
 return response.status===101?response:json({},response.status===429?429:503)
}
async function apiHandler(r,env,deps={}){
 const u=new URL(r.url)
 if(u.pathname==='/api/live')return socketConnect(r,env,deps)
 if(u.pathname==='/api/groups/live')return groupsSocket(r,env,deps)
 if(u.pathname==='/api/groups')return groupsApi(r,env,deps)
 if(u.pathname==='/api/feedback')return feedbackApi(r,env,deps)
 if(u.pathname==='/api/health'&&r.method==='GET'){
  const resetAt=await storageEpoch(env.DB)
  try{await vaultReady(env)}catch{return json({ready:false,error:'storage_unavailable'},503)}
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'9.6.0',transport:'binary-v1',sync:'event-v1',realtime:await realtimeReady(env)?'websocket-v1':false,offline:'trusted-v2',storage:storageFormat,encryption:'aes-gcm-v1',recovery:false,rateLimit:false,accountDelete:'server-v1',resetAt,transfer:false,firebaseAuth:Boolean(env.FIREBASE_PROJECT_ID)})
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
