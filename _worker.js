const json=(data,status=200)=>Response.json(data,{status,headers:{
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}})
const maxBody=950000
const jwksUrl='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const clockSkew=30
const utf=new TextEncoder()
const sealed=value=>typeof value==='string'&&value.length>=40&&value.length<=940000&&value.length%4===0&&/^[a-zA-Z0-9+/]+={0,2}$/.test(value)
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

async function deriveUserKeyHex(secret,uid){
 const key=await crypto.subtle.importKey('raw',utf.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return hex(await crypto.subtle.sign('HMAC',key,utf.encode('data:'+uid)))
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

async function apiHandler(r,env,deps={}){
 const u=new URL(r.url)
 if(u.pathname==='/api/health'&&r.method==='GET'){
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'8.2',transfer:false,firebaseAuth:Boolean(env.FIREBASE_PROJECT_ID)})
 }
 if(u.pathname!=='/api/cloud')return json({},404)
 if(r.method!=='POST')return json({},405)
 const origin=r.headers.get('origin')
 if((origin&&origin!==u.origin)||
   r.headers.get('content-type')!=='application/json'||
   (r.headers.has('sec-fetch-site')&&r.headers.get('sec-fetch-site')!=='same-origin'))return json({},403)

 const authHeader=r.headers.get('authorization')||''
 const legacyKey=r.headers.get('x-odak-key')||''
 let id='',firebaseClaims=null

 if(authHeader.startsWith('Bearer ')){
  if(!env.FIREBASE_PROJECT_ID)return json({error:'firebase_not_configured'},503)
  const token=authHeader.slice(7).trim()
  try{firebaseClaims=await verifyFirebaseToken(token,env.FIREBASE_PROJECT_ID,deps)}
  catch{return json({error:'auth_unavailable'},503)}
  if(!firebaseClaims)return json({error:'invalid_token'},401)
  if(firebaseClaims.email_verified!==true)return json({error:'email_not_verified'},403)
  id=await sha256('firebase:'+firebaseClaims.sub)
 }else if(/^[0-9a-f]{64}$/.test(legacyKey)){
  id=await sha256(legacyKey)
 }else{
  return json({},403)
 }

 let b
 try{b=await readLimited(r)}catch(e){return json({},e instanceof RangeError?413:400)}
 if(!b)return json({},400)

 if(b.action==='key'){
  if(!firebaseClaims)return json({},403)
  if(!env.ODAK_DATA_SECRET||typeof env.ODAK_DATA_SECRET!=='string'||env.ODAK_DATA_SECRET.length<16)
   return json({error:'data_secret_not_configured'},503)
  const userKey=await deriveUserKeyHex(env.ODAK_DATA_SECRET,firebaseClaims.sub)
  return json({key:userKey})
 }

 const db=env.DB
 if(b.action==='read'){
  const row=await db.prepare('SELECT revision,content FROM study WHERE id=?').bind(id).first()
  return row?json(row):json({},404)
 }
 if(b.action==='transfer')return json({},410)
 if(!Number.isSafeInteger(b.revision)||b.revision<0)return json({},400)
 if(b.action==='remove'){
  if(!b.revision)return json({},400)
  const a=await db.prepare('DELETE FROM study WHERE id=? AND revision=?').bind(id,b.revision).run()
  return json({},a.meta.changes?200:409)
 }
 if(b.action!=='save'||!sealed(b.content))return json({},400)
 const query=b.revision===0?
  db.prepare('INSERT OR IGNORE INTO study(id,revision,content,changed) VALUES(?,1,?,unixepoch())').bind(id,b.content):
  db.prepare('UPDATE study SET content=?,revision=revision+1,changed=unixepoch() WHERE id=? AND revision=?').bind(b.content,id,b.revision)
 const result=await query.run()
 return result.meta.changes?json({revision:b.revision+1}):json({},409)
}

export default {
 async fetch(request,env){
  try{
   if(new URL(request.url).pathname.startsWith('/api/'))return await apiHandler(request,{
    DB:env.DB,
    FIREBASE_PROJECT_ID:env.FIREBASE_PROJECT_ID,
    ODAK_DATA_SECRET:env.ODAK_DATA_SECRET
   })
   return await env.ASSETS.fetch(request)
  }catch{return json({},503)}
 }
}
