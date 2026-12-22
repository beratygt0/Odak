const json=(data,status=200)=>Response.json(data,{status,headers:{
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}})
const storageFormat='packed-v2'
const maxPacked=1800000, maxBody=2410000
const jwksUrl='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const clockSkew=30
const utf=new TextEncoder()
// Base64 is accepted only for compatibility with cached 8.3 clients.
function decodePacked(value){
 if(typeof value!=='string'||value.length<4||value.length>Math.ceil(maxPacked/3)*4||value.length%4!==0)return null
 let raw
 try{raw=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(value):Uint8Array.from(atob(value),c=>c.charCodeAt(0))}catch{return null}
 return validatePacked(raw)
}
function validatePacked(raw){
 if(!raw||raw.length>maxPacked)return null
 if(raw[0]===0&&raw[1]===123&&raw.at(-1)===125)return raw
 if(raw[0]===1&&raw.length>=19&&raw[1]===31&&raw[2]===139&&raw[3]===8)return raw
 return null
}
function packedBytes(value){return value instanceof Uint8Array?value:value instanceof ArrayBuffer?new Uint8Array(value):Uint8Array.from(value)}
function encodePacked(value){
 const bytes=packedBytes(value)
 if(typeof bytes.toBase64==='function')return bytes.toBase64()
 let str=''
 for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(str)
}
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
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'8.4',transport:'binary-v1',sync:'auto-v2',offline:'trusted-v2',storage:storageFormat,resetAt,transfer:false,firebaseAuth:Boolean(env.FIREBASE_PROJECT_ID)})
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
 if(b.format!==storageFormat)return json({error:'update_required'},426)
 const db=env.DB
 const resetAt=await storageEpoch(db)
 if(firebaseClaims.auth_time<resetAt)return json({error:'reauth_required'},401)
 if(b.action==='read'){
  const row=await db.prepare('SELECT revision,content FROM study WHERE id=?').bind(id).first()
  if(!row)return json({},404)
  if(r.headers.get('accept')==='application/octet-stream')return new Response(packedBytes(row.content),{headers:{
   'Content-Type':'application/octet-stream','X-Odak-Revision':String(row.revision),
   'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Accept'
  }})
  return json({revision:row.revision,content:encodePacked(row.content)})
 }
 if(!Number.isSafeInteger(b.revision)||b.revision<0)return json({},400)
 if(b.action==='remove'){
  if(!b.revision)return json({},400)
  const a=await db.prepare('DELETE FROM study WHERE id=? AND revision=?').bind(id,b.revision).run()
  return json({},a.meta.changes?200:409)
 }
 if(b.action!=='save')return json({},400)
 if(typeof b.content==='string'&&b.content.length>Math.ceil(maxPacked/3)*4)return json({},413)
 const content=binary?validatePacked(b.content):decodePacked(b.content)
 if(!content)return json({},400)
 const query=b.revision===0?
  db.prepare('INSERT OR IGNORE INTO study(id,revision,content,changed) VALUES(?,1,?,unixepoch())').bind(id,content.buffer):
  db.prepare('UPDATE study SET content=?,revision=revision+1,changed=unixepoch() WHERE id=? AND revision=?').bind(content.buffer,id,b.revision)
 const result=await query.run()
 return result.meta.changes?json({revision:b.revision+1}):json({},409)
}

export default {
 async fetch(request,env){
  try{
   if(new URL(request.url).pathname.startsWith('/api/'))return await apiHandler(request,{
    DB:env.DB,
    FIREBASE_PROJECT_ID:env.FIREBASE_PROJECT_ID
   })
   return await env.ASSETS.fetch(request)
  }catch{return json({},503)}
 }
}
