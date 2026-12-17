// Only the previous production origin is permitted during user-initiated migration.
const oldUrl='https://odak-ders-takibi.bronzypastry64.chatgpt.site/api/cloud'
const json=(data,status=200)=>Response.json(data,{status,headers:{
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}})
const maxBody=950000
const sealed=value=>typeof value==='string'&&value.length>=40&&value.length<=940000&&value.length%4===0&&/^[a-zA-Z0-9+/]+={0,2}$/.test(value)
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
async function apiHandler(r,env,send=fetch){
 const u=new URL(r.url)
 if(u.pathname==='/api/health'&&r.method==='GET'){
  await env.DB.prepare('SELECT revision FROM study LIMIT 0').first()
  return json({ready:true,version:'8.1',transfer:env.ALLOW_TRANSFER==='true'})
 }
 if(u.pathname!=='/api/cloud')return json({},404)
 if(r.method!=='POST')return json({},405)
 const key=r.headers.get('x-odak-key')||''
 const origin=r.headers.get('origin')
 if((origin&&origin!==u.origin)||!/^[0-9a-f]{64}$/.test(key)||
   r.headers.get('content-type')!=='application/json'||
   (r.headers.has('sec-fetch-site')&&r.headers.get('sec-fetch-site')!=='same-origin'))return json({},403)
 let b
 try{b=await readLimited(r)}catch(e){return json({},e instanceof RangeError?413:400)}
 if(!b)return json({},400)
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))).map(x=>x.toString(16).padStart(2,'0')).join('')
 const db=env.DB
 if(b.action==='read'){
  const row=await db.prepare('SELECT revision,content FROM study WHERE id=?').bind(id).first()
  return row?json(row):json({},404)
 }
 if(b.action==='transfer'){
  if(env.ALLOW_TRANSFER!=='true')return json({},410)
  if(await db.prepare('SELECT revision FROM study WHERE id=?').bind(id).first())return json({},409)
  // No passed-through method, host or payload. Only read the encrypted record.
  try{
   const response=await send(oldUrl,{method:'POST',headers:{'Content-Type':'application/json','X-Odak-Key':key},
    body:JSON.stringify({action:'read',revision:0}),redirect:'error',signal:AbortSignal.timeout(11000)})
   if(!response.ok)return json({},response.status===404?404:502)
   const row=await readLimited(response)
   if(!sealed(row?.content)||!Number.isSafeInteger(row.revision)||row.revision<1)return json({},502)
   return json({content:row.content})
  }catch{return json({},502)}
 }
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
   if(new URL(request.url).pathname.startsWith('/api/'))return await apiHandler(request,{DB:env.DB,ALLOW_TRANSFER:env.ALLOW_TRANSFER||'true'})
   return await env.ASSETS.fetch(request)
  }catch{return json({},503)}
 }
}
