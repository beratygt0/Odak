const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...extra,
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}})
const storageFormat='packed-v2'
const maxPacked=1800000, maxBody=4096, envelopeOverhead=30
const minuteLimit=60,dayLimit=1000,backupInterval=21600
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
const vaultSchemaCache=new WeakMap(),keyCache=new WeakMap(),rateCleanupCache=new WeakMap()
async function vaultSchema(db){
 let promise=vaultSchemaCache.get(db)
 if(!promise){
  promise=(async()=>{
   const row=await db.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='vault-v1'").first()
   if(row)return
   await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS odak_key_check (version INTEGER PRIMARY KEY, fingerprint TEXT NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS odak_rate (id TEXT PRIMARY KEY, minute INTEGER NOT NULL, minute_hits INTEGER NOT NULL, day INTEGER NOT NULL, day_hits INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS study_backup (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, content BLOB NOT NULL, changed INTEGER NOT NULL, captured INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare("CREATE TRIGGER IF NOT EXISTS odak_vault_insert BEFORE INSERT ON study WHEN typeof(NEW.content)!='blob' OR substr(NEW.content,1,1)!=X'02' BEGIN SELECT RAISE(ABORT,'vault_required'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS odak_vault_update BEFORE UPDATE OF content ON study WHEN typeof(NEW.content)!='blob' OR substr(NEW.content,1,1)!=X'02' BEGIN SELECT RAISE(ABORT,'vault_required'); END"),
    db.prepare("CREATE TRIGGER IF NOT EXISTS odak_backup_insert AFTER INSERT ON study BEGIN INSERT INTO study_backup(id,revision,content,changed,captured) VALUES(NEW.id,NEW.revision,NEW.content,NEW.changed,unixepoch()); END"),
    db.prepare('CREATE TRIGGER IF NOT EXISTS odak_backup_delete AFTER DELETE ON study BEGIN DELETE FROM study_backup WHERE id=OLD.id; END'),
    db.prepare("INSERT OR IGNORE INTO odak_storage_meta(epoch,reset_at) VALUES('vault-v1',unixepoch())")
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
async function consumeRate(db,id,now){
 const minute=Math.floor(now/60),day=Math.floor(now/86400)
 if(rateCleanupCache.get(db)!==day){
  // Retain only current-day counters, including deleted accounts, to prevent
  // delete/recreate bypass. The marker makes cleanup once/day across isolates.
  const marker=await db.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='rate-cleanup'").first()
  if(marker?.reset_at!==day)await db.batch([
   db.prepare("DELETE FROM odak_rate WHERE day<? AND NOT EXISTS (SELECT 1 FROM odak_storage_meta WHERE epoch='rate-cleanup' AND reset_at=?)").bind(day,day),
   db.prepare("INSERT INTO odak_storage_meta(epoch,reset_at) VALUES('rate-cleanup',?) ON CONFLICT(epoch) DO UPDATE SET reset_at=excluded.reset_at WHERE reset_at<excluded.reset_at").bind(day)
  ])
  rateCleanupCache.set(db,day)
 }
 const result=await db.prepare(`INSERT INTO odak_rate(id,minute,minute_hits,day,day_hits) VALUES(?,?,1,?,1)
 ON CONFLICT(id) DO UPDATE SET
 minute=excluded.minute,minute_hits=CASE WHEN odak_rate.minute=excluded.minute THEN odak_rate.minute_hits+1 ELSE 1 END,
 day=excluded.day,day_hits=CASE WHEN odak_rate.day=excluded.day THEN odak_rate.day_hits+1 ELSE 1 END
 WHERE (odak_rate.minute!=excluded.minute OR odak_rate.minute_hits<?) AND (odak_rate.day!=excluded.day OR odak_rate.day_hits<?)`).bind(id,minute,day,minuteLimit,dayLimit).run()
 if(result.meta.changes)return 0
 const row=await db.prepare('SELECT day,day_hits FROM odak_rate WHERE id=?').bind(id).first()
 return row?.day===day&&row.day_hits>=dayLimit?86400-now%86400:60-now%60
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
 // Make migration and first recovery checkpoint atomic, without overwriting a concurrent edit.
 await env.DB.batch([
  env.DB.prepare("UPDATE study SET content=? WHERE id=? AND revision=? AND substr(content,1,1) IN (X'00',X'01')").bind(encrypted.buffer,id,row.revision),
  env.DB.prepare("INSERT OR IGNORE INTO study_backup(id,revision,content,changed,captured) SELECT id,revision,content,changed,unixepoch() FROM study WHERE id=? AND revision=? AND substr(content,1,1)=X'02'").bind(id,row.revision)
 ])
}
async function saveVault(env,id,rev,content,now){
 const encrypted=await seal(env,id,rev+1,content),db=env.DB
 if(!rev)return db.prepare('INSERT OR IGNORE INTO study(id,revision,content,changed) VALUES(?,1,?,unixepoch())').bind(id,encrypted.buffer).run()
 const update=db.prepare('UPDATE study SET content=?,revision=revision+1,changed=unixepoch() WHERE id=? AND revision=?').bind(encrypted.buffer,id,rev)
 // One rolling recovery point. Only refresh after six hours (and only from
 // a verified previous record), avoiding a second write on every edit.
 const previous=await db.prepare('SELECT revision,content,changed FROM study WHERE id=? AND revision=? AND NOT EXISTS (SELECT 1 FROM study_backup WHERE id=? AND captured>?)').bind(id,rev,id,now-backupInterval).first()
 if(!previous)return update.run()
 let checkpoint
 try{
  const opened=await unseal(env,id,rev,previous.content)
  checkpoint=opened.legacy?await seal(env,id,rev,opened.content):packedBytes(previous.content)
 }catch(e){if(e?.message==='storage_corrupt')return update.run();throw e}
 const backup=db.prepare(`INSERT INTO study_backup(id,revision,content,changed,captured)
 SELECT id,revision,?,changed,? FROM study WHERE id=? AND revision=?
 ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,content=excluded.content,changed=excluded.changed,captured=excluded.captured
 WHERE study_backup.captured<=?`).bind(checkpoint.buffer,now,id,rev,now-backupInterval)
 const results=await db.batch([backup,update])
 return results[1]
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
async function apiHandler(r,env,deps={}){
 const u=new URL(r.url)
 if(u.pathname==='/api/health'&&r.method==='GET'){
  const resetAt=await storageEpoch(env.DB)
  try{await vaultReady(env)}catch{return json({ready:false,error:'storage_unavailable'},503)}
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'8.5.0',transport:'binary-v1',sync:'auto-v2',offline:'trusted-v2',storage:storageFormat,encryption:'aes-gcm-v1',recovery:'checkpoint-v1',rateLimit:'account-v1',resetAt,transfer:false,firebaseAuth:Boolean(env.FIREBASE_PROJECT_ID)})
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
 const now=Math.floor((deps.now?deps.now():Date.now())/1000)
 const wait=await consumeRate(db,id,now)
 if(wait)return json({error:'rate_limited'},429,{'Retry-After':String(wait)})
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

 if(b.action==='key'||b.action==='transfer')return json({error:'legacy_storage'},410)
 if(b.format!==storageFormat||(!binary&&b.action==='save')||(['read','recovery'].includes(b.action)&&r.headers.get('accept')!=='application/octet-stream'))return json({error:'update_required'},426)
 if(b.action==='read'){
  const row=await db.prepare('SELECT revision,content FROM study WHERE id=?').bind(id).first()
  if(!row)return json({},404)
  try{
   const opened=await unseal(env,id,row.revision,row.content)
   if(opened.legacy)await migrateRow(env,id,row,opened.content)
   return packedResponse(opened.content,row.revision)
  }catch(e){return vaultError(e)}
 }
 if(b.action==='recovery'){
  const row=await db.prepare('SELECT s.revision AS current_revision,b.revision,b.content,b.changed FROM study_backup b JOIN study s ON s.id=b.id WHERE b.id=?').bind(id).first()
  if(!row)return json({},404)
  try{
   const opened=await unseal(env,id,row.revision,row.content)
   if(opened.legacy)return json({error:'storage_corrupt'},422)
   return packedResponse(opened.content,row.current_revision,{'X-Odak-Backup-Revision':String(row.revision),'X-Odak-Backup-Changed':String(row.changed)})
  }catch(e){return vaultError(e)}
 }
 if(!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>=Number.MAX_SAFE_INTEGER)return json({},400)
 if(b.action==='remove'){
  if(!b.revision)return json({},400)
  const a=await db.prepare('DELETE FROM study WHERE id=? AND revision=?').bind(id,b.revision).run()
  return json({},a.meta.changes?200:409)
 }
 if(b.action!=='save')return json({},400)
 const content=validatePacked(b.content)
 if(!content)return json({},400)
 try{
  const result=await saveVault(env,id,b.revision,content,now)
  return result.meta.changes?json({revision:b.revision+1}):json({},409)
 }catch(e){return vaultError(e)}
}

export default {
 async fetch(request,env){
  try{
   if(new URL(request.url).pathname.startsWith('/api/'))return await apiHandler(request,env)
   return await env.ASSETS.fetch(request)
  }catch{return json({},503)}
 }
}
