import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import vm from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
function localDB(filename){
 const db=new DatabaseSync(filename)
 db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;')
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='study'").get())
  db.exec('CREATE TABLE study (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL, changed INTEGER NOT NULL) WITHOUT ROWID;')
 return {
  close:()=>db.close(),
  prepare(sql){
   const statement=(args=[])=>({
    bind:(...values)=>statement(values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v)),
    first:()=>db.prepare(sql).get(...args),
    all:()=>{
     const results=db.prepare(sql).all(...args)
     return {results,meta:{rows_read:results.length,rows_written:0}}
    },
    run:()=>{
     const meta=db.prepare(sql).run(...args)
     return {meta:{...meta,rows_read:0,rows_written:meta.changes||0}}
    }
   })
   return statement()
  },
  batch(statements){
   db.exec('BEGIN')
   try{const results=statements.map(s=>s.run());db.exec('COMMIT');return results}
   catch(e){db.exec('ROLLBACK');throw e}
  }
 }
}

const source=readFileSync(new URL('./_worker.js',import.meta.url),'utf8').replace('async function apiHandler','export async function apiHandler').replace('async function firebaseHelper','export async function firebaseHelper'); const {apiHandler:rawApiHandler,firebaseHelper}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
// All Firebase account mutations in tests use a synthetic in-memory provider.
const fakeFirebaseAccounts=new WeakMap()
function fakeFirebase(db){
 if(!fakeFirebaseAccounts.has(db))fakeFirebaseAccounts.set(db,new Set())
 const deleted=fakeFirebaseAccounts.get(db)
 return async(url,init)=>{
  const token=JSON.parse(init.body).idToken
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString())
  const uid=claims.sub
  if(deleted.has(uid))return Response.json({error:{message:'USER_NOT_FOUND'}},{status:400})
  if(url.includes('accounts:delete')){deleted.add(uid);assert.equal(init.redirect,'manual');return Response.json({})}
  assert.ok(url.includes('accounts:lookup'))
  assert.equal(init.redirect,'manual')
  return Response.json({users:[{localId:uid}]})
 }
}
function apiHandler(request,env,deps={}){
 return rawApiHandler(request,{...env,FIREBASE_WEB_API_KEY:'test-key'},{firebaseFetch:fakeFirebase(env.DB),...deps})
}
const host='https://example.test'
const requestAction=init=>init.headers['Content-Type']==='application/octet-stream'?'save':JSON.parse(init.body).action
const packRaw=(raw='{}')=>Buffer.concat([Buffer.from([0]),Buffer.from(raw)]).toString('base64')

function b64url(input){
 const buf=input instanceof Uint8Array?input:new TextEncoder().encode(input)
 return Buffer.from(buf).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
async function makeJwtSigner(){
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
 const pubJwk=await crypto.subtle.exportKey('jwk',pair.publicKey)
 pubJwk.kid='test-kid-1'
 const sign=async(claims,header={alg:'RS256',typ:'JWT',kid:'test-kid-1'})=>{
  const h=b64url(JSON.stringify(header)),p=b64url(JSON.stringify(claims))
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(h+'.'+p))
  return h+'.'+p+'.'+b64url(new Uint8Array(sig))
 }
 return {jwks:[pubJwk],sign}
}
const baseClaims=(uid,overrides={})=>{
 const now=Math.floor(Date.now()/1000)
 return {iss:'https://securetoken.google.com/odak-test-proj',aud:'odak-test-proj',sub:uid,iat:now-10,auth_time:now,exp:now+3600,email_verified:true,email:uid+'@example.test',...overrides}
}
const signerPromise=makeJwtSigner()

function cloudRequest(payload,headers,token){
 const {action,content,revision,format}=payload
 const base={Authorization:'Bearer '+token}
 if(action==='save')return new Request(host+'/api/cloud',{method:'POST',headers:{...base,'content-type':'application/octet-stream','x-odak-format':format||'','x-odak-revision':String(revision),...headers},body:Buffer.from(content,'base64')})
 return new Request(host+'/api/cloud',{method:'POST',headers:{...base,'content-type':'application/json',...(action==='read'||action==='recovery'?{Accept:'application/octet-stream'}:{}),...headers},body:JSON.stringify(payload)})
}
const binaryResponse=(content,revision)=>new Response(Buffer.from(content,'base64'),{headers:{'content-type':'application/octet-stream','x-odak-revision':String(revision)}})
async function fixture(t){
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-student-a'))
 const tokenB=await sign(baseClaims('uid-student-b'))
 const call=(payload,headers={},token=tokenA)=>apiHandler(cloudRequest({format:'packed-v2',...payload},headers,token),env,{jwks})
 return {env,call,jwks,sign,tokenA,tokenB}
}

test('İlk kayıt, farklı hesaplar, eşzamanlı güncelleme, silme',async t=>{
 const {env,call,tokenB,jwks,tokenA}=await fixture(t)
 const save={action:'save',revision:0,content:packRaw()}
 const read={action:'read'},remove={action:'remove',revision:1}
 assert.equal((await call(read)).status,404)
 assert.equal((await call(save)).status,200)
 assert.equal((await call(read,{},tokenB)).status,404)
 assert.equal((await call(save)).status,409)
 const readResult=await call(read)
 assert.equal(readResult.headers.get('x-odak-revision'),'1')
 assert.equal(Buffer.from(await readResult.arrayBuffer()).toString('base64'),save.content)
 const updates=await Promise.all([1,2].map(()=>call({...save,revision:1})))
 assert.deepEqual(updates.map(r=>r.status).sort(),[200,409])
 const erase=(token=tokenA,firebaseFetch=fakeFirebase(env.DB),DB=env.DB)=>apiHandler(cloudRequest({format:'packed-v2',...remove},{},token),{...env,DB},{jwks,firebaseFetch})
 // Firebase rejects old auth or fails: D1 remains byte-for-byte unchanged.
 const original=env.DB.prepare('SELECT * FROM study').first()
 const old=await apiHandler(cloudRequest({format:'packed-v2',...remove},{},tokenA),env,{jwks,now:()=>Date.now()+360000})
 assert.equal(old.status,403);assert.equal((await old.json()).error,'recent_login_required')
 const rejected=await erase(tokenA,async()=>Response.json({error:{message:'CREDENTIAL_TOO_OLD_LOGIN_AGAIN'}},{status:400}))
 assert.equal(rejected.status,403)
 assert.equal((await erase(tokenA,async()=>{throw Error('offline')})).status,503)
 assert.deepEqual(env.DB.prepare('SELECT * FROM study').first(),original)
 // Simulated D1 failure after confirmed Firebase deletion: retries, then
 // cleanup with the same verified token. No successful response on failure.
 let failures=0
 const failingDB={...env.DB,prepare(sql){if(sql==='DELETE FROM study WHERE id=?'){failures++;throw Error('temporarily unavailable')}return env.DB.prepare(sql)}}
 const partial=await erase(tokenA,fakeFirebase(env.DB),failingDB)
 assert.equal(partial.status,503);assert.equal((await partial.json()).error,'delete_cleanup_pending')
 assert.equal(failures,3);assert.deepEqual(env.DB.prepare('SELECT * FROM study').first(),original)
 assert.deepEqual(await (await erase()).json(),{deleted:true})
 assert.deepEqual(await (await erase()).json(),{deleted:true})
 assert.equal((await call(read)).status,404)
 assert.equal((await call(save)).status,401)
 // Other users are unaffected.
 assert.equal((await call(save,{},tokenB)).status,200)
})
test('Farklı köken, eski X-Odak-Key reddi, düz metin ve boyut sınırı',async t=>{
 const {env,call}=await fixture(t)
 for(const h of [{origin:'https://other.test'},{'sec-fetch-site':'cross-site'}])
  assert.equal((await call({action:'read'},h)).status,403)
 const legacyRes=await apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{'x-odak-key':'a'.repeat(64),'content-type':'application/json'},body:JSON.stringify({action:'read'})}),env)
 assert.equal(legacyRes.status,403)
 assert.equal((await call({action:'save',revision:0,content:'{}'})).status,400)
 assert.equal((await call({action:'save',revision:0,content:'A'.repeat(2420000)})).status,413)
})

test('Depolama geçişi yalnız bir kez eski kayıtları temizler; eski istemci ve oturum kayıt yazamaz',async t=>{
 const DB=localDB(':memory:');t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 const {jwks,sign}=await signerPromise
 const oldId=createHash('sha256').update('firebase:old-uid').digest('hex')
 DB.prepare('INSERT INTO study VALUES(?,1,?,unixepoch())').bind(oldId,'legacy-text').run()
 const health=async()=> (await apiHandler(new Request(host+'/api/health'),env)).json()
 const first=await health()
 assert.equal(first.ready,true);assert.equal(first.storage,'packed-v2')
 assert.equal(DB.prepare('SELECT count(*) AS n FROM study').first().n,0)
 const oldToken=await sign(baseClaims('old-uid',{auth_time:first.resetAt-3600}))
 const newToken=await sign(baseClaims('new-uid',{auth_time:first.resetAt}))
 const call=(body,token=newToken)=>apiHandler(cloudRequest(body,{},token),env,{jwks})
 const save={format:'packed-v2',action:'save',revision:0,content:packRaw('{"name":"Yeni"}')}
 assert.equal((await call({...save,format:undefined},oldToken)).status,401)
 const denied=await call(save,oldToken)
 assert.equal(denied.status,401);assert.equal((await denied.json()).error,'reauth_required')
 assert.equal((await call(save)).status,200)
 assert.equal(DB.prepare('SELECT typeof(content) AS storage FROM study').first().storage,'blob')
 assert.equal(DB.prepare('SELECT length(content) AS size FROM study').first().size,Buffer.from(save.content,'base64').length+30)
 assert.throws(()=>DB.prepare('INSERT INTO study VALUES(?,1,?,unixepoch())').bind(oldId,'old-write').run(),/legacy_storage|vault_required/)
 assert.equal((await health()).resetAt,first.resetAt)
 assert.equal(DB.prepare('SELECT count(*) AS n FROM study').first().n,1)
 assert.equal((await call({format:'packed-v2',action:'read'})).status,200)
})
test('GZIP gerçek çalışma kayıtlarını kayıpsız küçültür, BLOB saklar ve sıkıştırma sınırını denetler',async t=>{
 const c=await client(t)
 const example=await c.run(`(async()=>{
  const next=seed()
  for(let i=0;i<3000;i++)next.sessions.push({id:crypto.randomUUID(),s:i%20,d:'2026-12-'+String(i%28+1).padStart(2,'0'),ms:3600000,src:'Orijinal TYT Matematik',worked:30})
  const raw=JSON.stringify(next), packed=await packState(raw)
  const result=await unpackState(packed)
  const encoded=atob(packed)
  return {raw:utf.encode(raw).length,packed:encoded.length,mode:encoded.charCodeAt(0),equal:sameState(next,result),content:packed}
 })()`)
 assert.equal(example.mode,1);assert.equal(example.equal,true)
 assert.ok(example.packed<example.raw*.5)
 const response=await c.run('api("save",Uint8Array.from(atob('+JSON.stringify(example.content)+'),n=>n.charCodeAt(0)),0)')
 assert.equal(response.revision,1)
 assert.equal(c.lastFetch().init.headers['Content-Type'],'application/octet-stream')
 assert.equal(c.lastFetch().init.body.byteLength,example.packed)
 assert.equal(c.env.DB.prepare('SELECT length(content) AS size FROM study').first().size,example.packed+30)
 assert.equal((await c.run('api("read").then(r=>unpackState(r.content))')).sessions.length,3000)
 await assert.rejects(c.run('unpackState('+JSON.stringify(example.content)+','+Math.floor((example.raw+example.packed)/2)+')'),/sınırına/)
 console.log('Sentetik 3000 oturum: '+example.raw+' -> '+example.packed+' bayt')
})
test('Eski cihaz erişim işareti ve taslaklar yeni istemcide silinir, diğer tercihler korunur',async t=>{
 const storage=new Map([['odak.offline.access.v1','old'],['odak.pending.v1.old.draft','old'],['theme','saturn']])
 const c=await client(t,{storage,uid:null,offline:true})
 await c.run('offlineOpening')
 assert.equal(storage.has('odak.offline.access.v1'),false)
 assert.equal(storage.has('odak.pending.v1.old.draft'),false)
 assert.equal(storage.get('theme'),'saturn')
 assert.ok(!c.run('db'))
})
test('1,8 MB BLOB kabul edilir, üst sınır ve geçersiz biçim reddedilir',async t=>{
 const {env,call}=await fixture(t)
 const packed=packRaw('{"x":"'+ 'A'.repeat(1799991)+'"}')
 assert.equal(Buffer.from(packed,'base64').length,1800000)
 assert.equal((await call({action:'save',revision:0,content:packed})).status,200)
 assert.equal(env.DB.prepare('SELECT length(content) AS size FROM study').first().size,1800030)
 assert.equal((await call({action:'save',revision:1,content:packRaw('{"x":"'+ 'A'.repeat(1799992)+'"}')})).status,413)
 assert.equal((await call({action:'save',revision:1,content:'AAAA'})).status,400)
})
test('İkili ağ aktarımı: ham baytlar, revizyon, eski istemci reddi, yetki ve sınırlar',async t=>{
 const {env,call,jwks,tokenA,tokenB}=await fixture(t)
 const bytes=Buffer.from(packRaw('{"name":"Öğrenci"}'),'base64')
 const send=(body=bytes,headers={},token=tokenA)=>apiHandler(new Request(host+'/api/cloud',{
  method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/octet-stream','x-odak-format':'packed-v2','x-odak-revision':'0',...headers},body
 }),env,{jwks})
 assert.equal((await send(bytes,{origin:'https://other.test'})).status,403)
 assert.equal((await send(bytes,{},'invalid')).status,401)
 assert.equal((await send(bytes,{'x-odak-revision':'01'})).status,400)
 assert.equal((await send(bytes,{'x-odak-format':'legacy'})).status,426)
 assert.equal((await send(new Uint8Array(1800001))).status,413)
 assert.equal((await send(new Uint8Array([9,0,0]))).status,400)
 assert.deepEqual(await (await send()).json(),{revision:1})
 assert.equal((await send()).status,409)
 const read=()=>call({action:'read'},{Accept:'application/octet-stream'})
 const response=await read()
 assert.equal(response.headers.get('content-type'),'application/octet-stream')
 assert.equal(response.headers.get('x-odak-revision'),'1')
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes)
 assert.equal((await call({action:'read'},{Accept:'application/octet-stream'},tokenB)).status,404)
 const legacy=payload=>apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{Authorization:'Bearer '+tokenA,'content-type':'application/json'},body:JSON.stringify({format:'packed-v2',...payload})}),env,{jwks})
 assert.equal((await legacy({action:'read'})).status,426)
 assert.equal((await legacy({action:'save',revision:1,content:bytes.toString('base64')})).status,426)
 assert.equal((await legacy({action:'save',revision:1,content:'A'.repeat(5000)})).status,413)
 assert.equal((await read()).headers.get('x-odak-revision'),'1')
 const huge=Buffer.concat([Buffer.from([0]),Buffer.from('{"x":"'+ 'A'.repeat(1799991)+'"}')])
 assert.equal(huge.length,1800000)
 assert.equal((await send(huge,{'x-odak-revision':'1'})).status,200)
 assert.equal(env.DB.prepare('SELECT length(content) AS size FROM study').first().size,1800030)
 assert.equal((await read()).headers.get('x-odak-revision'),'2')
})
test('AES-GCM: ikili şifreli kayıt, hesap ve revizyon bağlama, eksik/değişmiş anahtarda yazma yok',async t=>{
 const {env,call,jwks,tokenA,tokenB}=await fixture(t)
 const aId=createHash('sha256').update('firebase:uid-student-a').digest('hex'),bId=createHash('sha256').update('firebase:uid-student-b').digest('hex')
 const content=packRaw('{"name":"private-study-name"}')
 assert.equal((await call({action:'save',revision:0,content})).status,200)
 const row=env.DB.prepare('SELECT content FROM study WHERE id=?').bind(aId).first()
 const encrypted=Buffer.from(row.content)
 assert.equal(encrypted[0],2);assert.equal(encrypted[1],1)
 assert.equal(encrypted.length,Buffer.from(content,'base64').length+30)
 assert.equal(encrypted.includes(Buffer.from('private-study-name')),false)
 assert.equal(Buffer.from(await (await call({action:'read'})).arrayBuffer()).toString('base64'),content)
 assert.equal((await call({action:'save',revision:0,content},{},tokenB)).status,200)
 const other=Buffer.from(env.DB.prepare('SELECT content FROM study WHERE id=?').bind(bId).first().content)
 assert.notDeepEqual(other,encrypted)
 env.DB.prepare('UPDATE study SET content=? WHERE id=?').bind(encrypted,bId).run()
 assert.equal((await call({action:'read'},{},tokenB)).status,422)
 env.DB.prepare('UPDATE study SET revision=2 WHERE id=?').bind(aId).run()
 assert.equal((await call({action:'read'})).status,422)
 env.DB.prepare('UPDATE study SET revision=1 WHERE id=?').bind(aId).run()
 const badEnv={...env,ODAK_DATA_KEY_1:'cd'.repeat(32)}
 const noKey={...env,ODAK_DATA_KEY_1:undefined}
 for(const e of [badEnv,noKey]){
  assert.equal((await apiHandler(new Request(host+'/api/health'),e)).status,503)
  assert.equal((await apiHandler(cloudRequest({format:'packed-v2',action:'save',revision:1,content},{},tokenA),e,{jwks})).status,503)
 }
 assert.equal(env.DB.prepare('SELECT revision FROM study WHERE id=?').bind(aId).first().revision,1)
 const rotated={...env,ODAK_DATA_KEY_2:'ef'.repeat(32),ODAK_DATA_KEY_VERSION:'2'}
 assert.equal((await apiHandler(cloudRequest({format:'packed-v2',action:'read'},{},tokenA),rotated,{jwks})).status,200)
 assert.equal((await apiHandler(cloudRequest({format:'packed-v2',action:'save',revision:1,content},{},tokenA),rotated,{jwks})).status,200)
 assert.equal(env.DB.prepare('SELECT content FROM study WHERE id=?').bind(aId).first().content[1],2)
})
test('Mevcut packed-v2 BLOB okununca aynı revizyonda şifrelenir; yedek oluşmaz ve eski düz yazmalar reddedilir',async t=>{
 const DB=localDB(':memory:');t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 const id=createHash('sha256').update('firebase:pre-vault').digest('hex'),raw=Buffer.from(packRaw('{"name":"önceki"}'),'base64')
 DB.prepare('INSERT INTO study VALUES(?,7,?,unixepoch())').bind(id,raw).run()
 assert.equal((await apiHandler(new Request(host+'/api/health'),env)).status,200)
 const {jwks,sign}=await signerPromise,token=await sign(baseClaims('pre-vault'))
 const req=()=>cloudRequest({action:'read',format:'packed-v2'},{},token)
 const result=await apiHandler(req(),env,{jwks})
 assert.equal(result.headers.get('x-odak-revision'),'7')
 assert.deepEqual(Buffer.from(await result.arrayBuffer()),raw)
 const row=DB.prepare('SELECT revision,content FROM study WHERE id=?').bind(id).first()
 assert.equal(row.revision,7);assert.equal(row.content[0],2)
 assert.equal(DB.prepare("SELECT name FROM sqlite_master WHERE name='study_backup'").first(),undefined)
 assert.throws(()=>DB.prepare('UPDATE study SET content=? WHERE id=?').bind(raw,id).run(),/vault_required/)
})
test('Eski yedek tablosu ve triggerlar temizlenir, aktif şifreli kayıt korunur ve yeni kopya oluşmaz',async t=>{
 const {env,call,jwks,tokenA}=await fixture(t)
 const DB=env.DB
 const id=createHash('sha256').update('firebase:uid-student-a').digest('hex')
 const data=n=>packRaw(JSON.stringify({name:n}))
 assert.equal((await call({action:'save',revision:0,content:data('ilk')})).status,200)
 assert.equal((await call({action:'save',revision:1,content:data('güncel')})).status,200)
 const before=DB.prepare('SELECT revision,content,changed FROM study WHERE id=?').bind(id).first()
 // Simulate the deployed 8.5 schema, with a separate checkpoint.
 DB.prepare("DELETE FROM odak_storage_meta WHERE epoch='vault-no-backup-v1'").run()
 DB.prepare("INSERT INTO odak_storage_meta VALUES('vault-v1',unixepoch())").run()
 DB.prepare('CREATE TABLE study_backup (id TEXT PRIMARY KEY, revision INTEGER, content BLOB, changed INTEGER, captured INTEGER)').run()
 DB.prepare('INSERT INTO study_backup SELECT id,revision,content,changed,unixepoch() FROM study').run()
 DB.prepare('CREATE TRIGGER odak_backup_insert AFTER INSERT ON study BEGIN INSERT INTO study_backup VALUES(NEW.id,NEW.revision,NEW.content,NEW.changed,unixepoch()); END').run()
 DB.prepare('CREATE TRIGGER odak_backup_delete AFTER DELETE ON study BEGIN DELETE FROM study_backup WHERE id=OLD.id; END').run()
 const upgraded={...env,DB:{...DB}}
 assert.equal((await apiHandler(new Request(host+'/api/health'),upgraded)).status,200)
 assert.deepEqual(DB.prepare('SELECT revision,content,changed FROM study WHERE id=?').bind(id).first(),before)
 assert.equal(DB.prepare("SELECT name FROM sqlite_master WHERE name IN ('study_backup','odak_backup_insert','odak_backup_delete')").first(),undefined)
 const req=payload=>apiHandler(cloudRequest({format:'packed-v2',...payload},{},tokenA),upgraded,{jwks})
 const read=await req({action:'read'})
 assert.equal(read.headers.get('x-odak-revision'),'2')
 assert.equal(Buffer.from(await read.arrayBuffer()).toString('base64'),data('güncel'))
 assert.equal((await req({action:'recovery'})).status,410)
 assert.equal((await req({action:'save',revision:2,content:data('yeni')})).status,200)
 assert.equal((await req({action:'remove',revision:3})).status,200)
 assert.equal((await req({action:'save',revision:0,content:data('tekrar')})).status,401)
 assert.equal(DB.prepare("SELECT name FROM sqlite_master WHERE name='study_backup'").first(),undefined)
})
test('WebSocket doğrulanmış hesaba bağlanır, kayıt sonrası revizyon bildirir, ilk bağlantı boşluğu kapanır',async t=>{
 const {env,call,jwks,tokenA,tokenB}=await fixture(t)
 const events=[],accountId=createHash('sha256').update('firebase:uid-student-a').digest('hex')
 const otherId=createHash('sha256').update('firebase:uid-student-b').digest('hex')
 env.REALTIME={idFromName:id=>id,get:id=>({async fetch(url,init){
  const path=new URL(url).pathname
  if(path==='/health')return new Response('odak-sync-v1')
  if(path==='/subscribe'){
   assert.equal(init.headers['Sec-WebSocket-Protocol'],'odak-sync-v1')
   assert.equal(init.headers.Authorization,undefined)
   events.push({id,path,connection:init.headers['X-Odak-Connection']})
   return {status:101}
  }
  const payload=JSON.parse(init.body)
  events.push({id,path,payload})
  return new Response(null,{status:204})
 }})}
 const save={action:'save',revision:0,content:packRaw()}
 assert.equal((await call(save)).status,200)
 assert.equal(events.at(-1).id,host+":"+accountId)
 assert.deepEqual(events.at(-1).payload,{revision:1})
 const socketRequest=(token,origin=host)=>new Request(host+'/api/live',{headers:{Upgrade:'websocket',Origin:origin,'Sec-WebSocket-Protocol':'odak-sync-v1, '+token}})
 const socket=(token,origin)=>apiHandler(socketRequest(token,origin),env,{jwks})
 assert.equal((await socket(tokenA,'https://elsewhere.test')).status,403)
 assert.equal((await socket('bad-token')).status,401)
 assert.equal((await socket(tokenA)).status,101)
 assert.equal(events.at(-2).path,'/subscribe')
 assert.equal(events.at(-1).path,'/initial')
 assert.deepEqual(events.at(-1).payload,{id:events.at(-2).connection,revision:1})
 assert.equal((await socket(tokenB)).status,101)
 assert.equal(events.at(-1).id,host+":"+otherId)
 assert.equal(events.at(-1).payload.revision,0)
 const before=events.length
 assert.equal((await call(save)).status,409)
 assert.equal(events.length,before)
 assert.equal((await call({action:'save',revision:1,content:packRaw('{"name":"new"}')})).status,200)
 assert.deepEqual(events.at(-1).payload,{revision:2})
 assert.equal((await call({action:'remove',revision:2})).status,200)
 assert.deepEqual(events.at(-1).payload,{revision:0})
 const health=await (await apiHandler(new Request(host+'/api/health'),env)).json()
 assert.equal(health.realtime,'websocket-v1')
 assert.equal(health.sync,'event-v1')
})
test('Bildirim Workerı yalnız revizyon iletir, hesap verisi veya kalıcı depolama kullanmaz',async()=>{
 const relaySource=readFileSync(new URL('./realtime/worker.mjs',import.meta.url),'utf8').replace("import { DurableObject } from 'cloudflare:workers'","class DurableObject {constructor(){}}")
 const {SyncRoom,default:worker}=await import('data:text/javascript;base64,'+Buffer.from(relaySource).toString('base64'))
 const id='00000000-0000-4000-8000-000000000001',messages=[],other=[],closed=[]
 const mock=(tag,expires,log)=>({tag,deserializeAttachment:()=>({expires}),send:s=>log.push(JSON.parse(s)),close:code=>closed.push(code)})
 const now=Math.floor(Date.now()/1000)
 const one=mock(id,now+60,messages),two=mock('other',now+60,other),expired=mock('old',now-1,[])
 const sockets=[one,two,expired],ctx={getWebSockets:tag=>tag?sockets.filter(s=>s.tag===tag):sockets}
 const room=new SyncRoom(ctx,{})
 const post=(path,payload)=>room.fetch(new Request(host+path,{method:'POST',body:JSON.stringify(payload)}))
 assert.equal((await worker.fetch()).status,404)
 assert.equal((await post('/initial',{id,revision:2})).status,204)
 assert.deepEqual(messages,[{type:'ready',revision:2}]);assert.deepEqual(other,[])
 assert.equal((await post('/changed',{revision:3,content:'not forwarded'})).status,204)
 assert.deepEqual(other,[{type:'change',revision:3}]);assert.deepEqual(messages.at(-1),{type:'change',revision:3})
 assert.deepEqual(closed,[4001])
 assert.equal((await post('/changed',{revision:-1})).status,400)
 await room.webSocketMessage(one,'attempt')
 assert.equal(closed.at(-1),1008)
})
test('Eski hız sayacı temizlenir; okumalar ve bağlantılar D1 sayaç yazmaz',async t=>{
 const {env,call,jwks,tokenA}=await fixture(t)
 const id=createHash('sha256').update('firebase:uid-student-a').digest('hex')
 assert.equal((await call({action:'save',revision:0,content:packRaw()})).status,200)
 const original=env.DB.prepare('SELECT * FROM study WHERE id=?').bind(id).first()
 env.DB.prepare('CREATE TABLE odak_rate(id TEXT PRIMARY KEY,minute INTEGER,minute_hits INTEGER,day INTEGER,day_hits INTEGER)').run()
 env.DB.prepare('INSERT INTO odak_rate VALUES(?,1,2,3,4)').bind(id).run()
 env.DB.prepare("INSERT INTO odak_storage_meta VALUES('rate-cleanup',1)").run()
 let writes=0
 const upgraded={...env,DB:{...env.DB,prepare(sql){
  if(/^\s*(INSERT|UPDATE|DELETE|DROP|CREATE)\b/i.test(sql))writes++
  return env.DB.prepare(sql)
 }}}
 const health=await (await apiHandler(new Request(host+'/api/health'),upgraded)).json()
 assert.equal(health.rateLimit,false)
 assert.equal(env.DB.prepare("SELECT name FROM sqlite_master WHERE name='odak_rate'").first(),undefined)
 assert.equal(env.DB.prepare("SELECT reset_at FROM odak_storage_meta WHERE epoch='rate-cleanup'").first(),undefined)
 assert.deepEqual(env.DB.prepare('SELECT * FROM study WHERE id=?').bind(id).first(),original)
 writes=0
 const burst=await Promise.all(Array.from({length:65},()=>apiHandler(cloudRequest({action:'read',format:'packed-v2'},{},tokenA),upgraded,{jwks})))
 assert.equal(burst.filter(r=>r.status===200).length,65)
 assert.equal(writes,0)
 const save=await apiHandler(cloudRequest({action:'save',revision:1,format:'packed-v2',content:packRaw('{"name":"next"}')},{},tokenA),upgraded,{jwks})
 assert.equal(save.status,200);assert.equal(writes,1)
})
test('429 yanıtı yerel taslağı korur, aynı bekleme süresinde tekrar ağ isteği yapmaz',async t=>{
 const c=await client(t)
 await prepareWorkspace(c)
 let calls=0
 c.setFetch(async()=>{calls++;return Response.json({error:'rate_limited'},{status:429,headers:{'Retry-After':'60'}})})
 await c.run('db.name="Bekleyen";save()')
 assert.equal(c.run('dirty'),true);assert.equal(c.storage.size,1)
 await c.run('push()')
 assert.equal(calls,1)
 c.run('clearRetry()')
})
test('Statik varlıklar API yoluna girmez ve iki dağıtım işinde routes dosyası paketlenir',async()=>{
 const routes=JSON.parse(readFileSync(new URL('./_routes.json',import.meta.url),'utf8'))
 assert.deepEqual(routes,{version:1,include:['/api/*','/__/auth/*'],exclude:[]})
 const proxy=await firebaseHelper(new Request('https://odak-yks.pages.dev/__/auth/handler?state=abc',{headers:{cookie:'private',authorization:'private'}}),async(url,init)=>{
  assert.equal(url,'https://odak-1bfed.firebaseapp.com/__/auth/handler?state=abc')
  assert.equal(init.headers.has('cookie')||init.headers.has('authorization'),false)
  return new Response('ok',{headers:{'Set-Cookie':'test=1'}})
 })
 assert.equal(proxy.headers.has('set-cookie'),false)
 assert.match(proxy.headers.get('cache-control'),/no-store/)
 assert.equal(await proxy.text(),'ok')
 assert.equal((await firebaseHelper(new Request('https://odak-yks.pages.dev/__/auth/other'))).status,404)
 const workflow=readFileSync(new URL('./.github/workflows/deploy.yml',import.meta.url),'utf8')
 assert.equal((workflow.match(/run: npm run build/g)||[]).length,2)
})
test('Eski hesap aktarımı kapalı; eski sunucuya istek çıkmaz',async t=>{
 const {call}=await fixture(t)
 assert.equal((await call({action:'transfer'})).status,410)
 assert.equal((await call({action:'read'})).status,404)
})
function fakeIndexedDB(records,authKeys=new Set()){
 return {open(name){
  const values=name==='firebaseLocalStorageDb'?new Map([...authKeys].map(k=>[k,true])):records
  const req={}
  queueMicrotask(()=>{
   req.result={close(){},createObjectStore(){},transaction(_name,mode){
    let pending=0,completed=false
    const tx={}
    function request(fn){
     const r={};pending++
     queueMicrotask(()=>{
      try{r.result=fn();r.onsuccess?.()}
      catch(error){tx.error=error;tx.onabort?.();completed=true}
      finally{pending--;if(!pending&&!completed)setImmediate(()=>{if(!pending&&!completed){completed=true;tx.oncomplete?.()}})}
     })
     return r
    }
    tx.objectStore=()=>({
     get:k=>request(()=>structuredClone(values.get(k))),getKey:k=>request(()=>values.has(k)?k:undefined),
     put:(v,k)=>request(()=>{if(mode!=='readwrite')throw Error('readonly');values.set(k,structuredClone(v))}),
     delete:k=>request(()=>values.delete(k))
    })
    return tx
   }}
   req.onsuccess?.()
  })
  return req
 }}
}
async function client(t,{storage=new Map(),server,uid='uid-student-a',offlineRecords=new Map(),offline=false,sessionRecords=new Map(),authKeys=new Set(),socketClass}={}){
 const {env,jwks,tokenA,tokenB}=server||await fixture(t)
 let user=uid?{uid,emailVerified:true,displayName:'Test Öğrencisi'}:null,storageFails=false
 let fetchRequest,fetchCount=0,intervals=[],fetchImpl,authObserved,authFailed
 fetchImpl=(path,init)=>apiHandler(new Request(host+path,init),env,{jwks})
 const fetch=(path,init)=>{fetchRequest={path,init};fetchCount++;return fetchImpl(path,init)}
 const node={innerHTML:'<section id="startup">Odak açılıyor…</section>',classList:{toggle(){}},dataset:{},style:{setProperty(){}},setAttribute(){},removeAttribute(){},addEventListener(){},close(){},showModal(){},focus(){},select(){},scrollIntoView(){},querySelector(selector){return selector==='#startup'&&!node.innerHTML.includes('id="startup"')?null:node},querySelectorAll(){return []}}
 const events={}
 const listen=target=>({...node,addEventListener:(name,fn)=>{(events[target+':'+name]||=[]).push(fn)}})
 const documentNode=listen('document'),windowNode=listen('window')
 documentNode.hidden=false
 const insideNode={...node,hidden:true}
 const document={...documentNode,documentElement:node,body:node,readyState:'loading',querySelector:selector=>selector==='#inside'?insideNode:node,querySelectorAll:()=>[]}
 const navigator={userAgent:'Desktop',platform:'Linux',onLine:!offline}
 const context=vm.createContext({indexedDB:fakeIndexedDB(offlineRecords,authKeys),navigator,matchMedia:()=>({matches:false}),isSecureContext:false,crypto,TextEncoder,TextDecoder,atob,btoa,AbortSignal,Response,Blob,CompressionStream,DecompressionStream,fetch,console,
  document,sessionStorage:{get length(){return sessionRecords.size},key(i){return [...sessionRecords.keys()][i]??null},getItem(k){return sessionRecords.get(k)??null},removeItem(k){sessionRecords.delete(k)},setItem(k,v){sessionRecords.set(k,String(v))}},
  window:windowNode,localStorage:{get length(){return storage.size},key(i){return [...storage.keys()][i]??null},removeItem(k){storage.delete(k)},setItem(k,v){if(storageFails)throw Error('quota');storage.set(k,String(v))},getItem(k){return storage.get(k)??null}},confirm:()=>true,
  setInterval(fn,ms){intervals.push({fn,ms})},clearInterval(){},setTimeout,clearTimeout,URL,WebSocket:socketClass,location:{hash:'',href:host+'/'}})
 const asset=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8')
 for(const [,name] of asset('index.html').matchAll(/<script src="\/([\w.-]+)\?/g)){
  if(name==='sync.js'){
   context.observeFirebaseAuth=(success,failure)=>{authObserved=success;authFailed=failure}
   context.getFirebaseToken=async()=>user?.uid==='uid-student-b'?tokenB:tokenA
   context.currentFirebaseUser=()=>user
  }
  vm.runInContext(asset(name),context,{filename:name})
 }
 // Wait only for the local restore, never for the simulated Firebase callback.
 if(!offline)await vm.runInContext('offlineOpening',context)
 t.after(()=>vm.runInContext('clearRetry();stopRealtime(true)',context))
 return {run:s=>vm.runInContext(s,context),storage,offlineRecords,user,env,jwks,tokenA,tokenB,navigator,
  changeUser(next){user=next},failStorage(v){storageFails=v},
  authResult(next=user){user=next;return authObserved(next)},authFailure(error){return authFailed(error)},
  intervals,events,document,lastFetch:()=>fetchRequest,fetchCount:()=>fetchCount,setFetch(fn){fetchImpl=fn}}
}
test('İlk giriş ekranı yalnız Firebase oturum yok sonucunu verdiğinde çizilir',async t=>{
 const c=await client(t,{uid:null})
 assert.match(c.run('gate.innerHTML'),/id="startup"/)
 assert.equal(c.run('authStartupPending'),true)
 c.run('let loginScreens=0; authScreen=()=>{loginScreens++}')
 await c.authResult(null)
 assert.equal(c.run('loginScreens'),1)
 assert.equal(c.run('authStartupPending'),false)
 await c.authResult(null)
 assert.equal(c.run('loginScreens'),1)
})
test('Kayıtlı çevrimiçi oturum yüklenirken giriş ekranı çizilmez',async t=>{
 const server=await fixture(t),a=await client(t,{server})
 await prepareWorkspace(a)
 const b=await client(t,{server})
 b.run('let loginScreens=0; authScreen=()=>{loginScreens++}; render=()=>{}')
 let release,started
 const awaiting=new Promise(r=>started=r),blocked=new Promise(r=>release=r)
 b.setFetch(async(path,init)=>{
  if(requestAction(init)==='read'){started();await blocked}
  return apiHandler(new Request(host+path,init),b.env,{jwks:b.jwks})
 })
 const opening=b.authResult()
 await awaiting
 assert.equal(b.run('loginScreens'),0)
 assert.match(b.run('gate.innerHTML'),/id="startup"/)
 assert.equal(b.run('authStartupPending'),true)
 release()
 await opening
 assert.equal(b.run('revision'),1)
 assert.equal(b.run('loginScreens'),0)
 assert.equal(b.run('authStartupPending'),false)
})
test('SDK yüklenemezse kayıtlı cihaz yokken Türkçe giriş uyarısı gösterilir',async t=>{
 const c=await client(t,{uid:null})
 c.run('let loginMessage=null; authScreen=(view,error)=>{loginMessage=error}')
 assert.equal(c.run('loginMessage'),null)
 await c.authFailure(new Error('failed to fetch'))
 assert.match(c.run('loginMessage'),/Oturum doğrulanamadı/)
 assert.equal(c.run('authStartupPending'),false)
 assert.equal(c.run('fbBooted'),false)
})
test('SDK yükleme hatasında önceden doğrulanmış cihaz verisi giriş ekranı göstermeden açılır',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 assert.equal(offlineRecords.size,1)
 const b=await client(t,{server,storage,offlineRecords,uid:null})
 b.run('let loginScreens=0; authScreen=()=>{loginScreens++}; render=()=>{}')
 await b.authFailure(new Error('network failure'))
 assert.equal(b.run('loginScreens'),0)
 assert.equal(b.run('offlineOnly'),true)
 assert.equal(b.run('revision'),1)
 assert.equal(b.run('authStartupPending'),false)
})
test('Uzun süre kapalı kalan güvenilen cihaz Firebase yanıtı olmadan açılır ve sonradan otomatik eşitlenir',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 await a.run('db.name="Hatırlanan öğrenci";save()')
 const b=await client(t,{server,storage,offlineRecords,uid:null})
 assert.equal(b.run('db.name'),'Hatırlanan öğrenci')
 assert.equal(b.run('gate.hidden'),true)
 assert.equal(b.run('inside.hidden'),false)
 assert.equal(b.run('authStartupPending'),false)
 assert.equal(b.run('offlineOnly'),true)
 assert.equal(b.fetchCount(),0)
 b.run('render=()=>{}')
 await b.run('db.tasks.push({id:"cold-start",name:"Açılış görevi",s:1,d:now(),done:false});save()')
 assert.equal(b.fetchCount(),0)
 let release,started
 const awaiting=new Promise(r=>started=r),blocked=new Promise(r=>release=r)
 b.setFetch(async(path,init)=>{
  if(requestAction(init)==='read'){started();await blocked}
  return apiHandler(new Request(host+path,init),b.env,{jwks:b.jwks})
 })
 const pending=b.authResult({uid:'uid-student-a',emailVerified:true})
 await awaiting
 assert.equal(b.run('gate.hidden'),true)
 assert.equal(b.run('db.tasks[0].id'),'cold-start')
 release();await pending
 assert.equal(b.run('offlineOnly'),false)
 assert.equal(b.run('dirty'),false)
 assert.equal(b.run('revision'),3)
 assert.equal((await b.run('api("read").then(r=>unpackState(r.content))')).tasks[0].id,'cold-start')
})
test('Cihaz kaydı eksikse giriş ekranı yanıp sönmeden normal Firebase açılışı devam eder',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 offlineRecords.clear()
 const b=await client(t,{server,storage,offlineRecords})
 assert.equal(b.run('!!db'),false)
 assert.equal(b.run('offlineOnly'),false)
 assert.match(b.run('gate.innerHTML'),/id="startup"/)
 assert.equal(b.run('authStartupPending'),true)
 b.run('render=()=>{};authScreen=()=>{throw Error("unexpected sign-in")}')
 await b.authResult()
 assert.equal(b.run('revision'),1)
 assert.equal(b.run('authStartupPending'),false)
 assert.equal(offlineRecords.size,1)
})
test('Hızlı cihaz açılışından sonra doğrulanmış oturum yoksa veya e-posta doğrulanmamışsa yerel hesap kapanır',async t=>{
 const server=await fixture(t)
 for(const next of [null,{uid:'uid-student-a',emailVerified:false}]){
  const storage=new Map(),offlineRecords=new Map()
  const a=await client(t,{server,storage,offlineRecords})
  a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
  // Each iteration uses an existing remote account after the first one.
  a.run('render=()=>{};authScreen=()=>{}')
  if(!next)await prepareWorkspace(a)
  else await a.run('openFirebaseWorkspace(currentFirebaseUser())')
  const b=await client(t,{server,storage,offlineRecords,uid:null})
  assert.equal(b.run('!!db'),true)
  b.run('authScreen=()=>{};verifyScreen=()=>{}')
  await b.authResult(next)
  assert.equal(b.run('!!db'),false)
  assert.equal(b.run('offlineAccess()'),null)
  assert.equal(b.fetchCount(),0)
 }
})
test('Geciken Firebase token yenilemesi yerel hesabı kapatmaz ve bir sonraki eşitlemeye izin verir',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 const b=await client(t,{server,storage,offlineRecords})
 b.run('let originalToken=getFirebaseToken, originalTimeout=setTimeout;getFirebaseToken=()=>new Promise(()=>{});setTimeout=(fn,ms)=>originalTimeout(fn,ms===10000?0:ms)')
 await b.authResult()
 assert.equal(b.run('!!db'),true)
 assert.equal(b.run('offlineOnly'),true)
 assert.equal(b.run('offlineResuming'),false)
 assert.equal(b.fetchCount(),0)
 b.run('getFirebaseToken=originalToken;setTimeout=originalTimeout;render=()=>{}')
 await b.events['window:focus'][0]()
 assert.equal(b.run('offlineOnly'),false)
 assert.equal(b.run('revision'),1)
})
test('Açılış ekranı DOM hazır olduğunda hata göstermez; yalnız uzun beklemede yeniden deneme sunar',()=>{
 const messages={textContent:'Odak açılıyor…'},retry={hidden:true,onclick:null,getAttribute(){},setAttribute(){},addEventListener(_event,fn){this.onclick=fn}}
 const panel={isConnected:true,closest:()=>null}
 let timeout,reloads=0
 vm.runInNewContext(readFileSync(new URL('./startup.js',import.meta.url),'utf8'),{
  document:{getElementById:id=>({startup:panel,starting:messages,'retry-start':retry})[id]},
  location:{reload(){reloads++}},setTimeout(fn,ms){assert.equal(ms,12000);timeout=fn}
 })
 assert.equal(messages.textContent,'Odak açılıyor…')
 assert.equal(retry.hidden,true)
 timeout()
 assert.match(messages.textContent,/beklenenden uzun/)
 assert.equal(retry.hidden,false)
 retry.onclick({preventDefault(){}})
 assert.equal(reloads,1)
})
test('Gerçek istemci koduyla sıkıştırılmış kayıt ve okuma',async t=>{
 const c=await client(t)
 assert.equal(c.run('typeof derive'),'undefined')
 assert.equal(c.run('typeof connect'),'undefined')
 assert.equal(c.run('typeof landing'),'undefined')
 const data=c.run('seed()')
 data.sessions.push({id:crypto.randomUUID(),s:1,d:'2026-12-15',ms:3600000})
 data.timer={s:1,start:Date.now()-60000,parts:[]}
 const encrypted=await c.run('packState('+JSON.stringify(JSON.stringify(data))+')')
 const saved=await c.run('api("save",Uint8Array.from(atob('+JSON.stringify(encrypted)+'),n=>n.charCodeAt(0)),0)')
 assert.equal(saved.revision,1)
 assert.equal((await c.run('api("read").then(r=>unpackState(r.content))')).sessions[0].id,data.sessions[0].id)
 assert.equal((await c.run('api("read").then(r=>unpackState(r.content)).then(upgrade)')).timer.start,data.timer.start)
})
test('Bozuk sıkıştırılmış kayıt açılamaz ve yeni kayıt oluşturmaz',async t=>{
 const c=await client(t)
 await assert.rejects(c.run('unpackState("'+ 'A'.repeat(64)+'")'))
 await assert.rejects(c.run('api("read")'),{status:404})
})
test('Canlı bağlantı uzun kesintiden sonra yenilemeden döner, bekleme hata görünümü almaz',async t=>{
 const sockets=[]
 class Socket {constructor(){sockets.push(this)} close(){}}
 const c=await client(t,{socketClass:Socket})
 c.run(`db=seed();workspaceUid=currentFirebaseUser().uid
 const flags={}
 $('#cloud').classList.toggle=(key,value)=>flags[key]=value
 setTimeout=(fn,ms)=>({fn,ms});clearTimeout=()=>{}`)
 await c.run('connectRealtime()')
 for(const delay of [2000,5000,15000,30000,60000,120000,120000]){
  sockets.at(-1).onclose()
  assert.equal(c.run('liveRetry.ms'),delay)
  assert.equal(c.run('flags.retry'),false)
  assert.equal(c.run('flags.connecting'),true)
  c.run('liveRetry.fn()')
  await new Promise(resolve=>setImmediate(resolve))
 }
 assert.equal(sockets.length,8)
 await sockets.at(-1).onmessage({data:JSON.stringify({type:'ready',revision:0})})
 assert.equal(c.run('liveDeadline===null&&liveRetry===null&&liveReady'),true)
 assert.equal(c.run('syncStatus()'),'Eşitlendi')
 assert.equal(c.run('flags.connecting'),false)
 c.run("state('Kaydedilemedi · Tekrar dene')")
 assert.equal(c.run('flags.retry'),true)
 assert.equal(c.fetchCount(),0)
 sockets.at(-1).onclose()
 c.document.hidden=true
 c.events['document:visibilitychange'][0]()
 assert.equal(c.run('liveRetry'),null)
})

test('Kronometre olay bazlı iki cihazda eşitlenir; boşta yoklama ve kendi revizyonunu tekrar okuma yoktur',async t=>{
 const server=await fixture(t),a=await client(t,{server})
 let createdResolve
 const created=new Promise(r=>createdResolve=r)
 const sockets=[]
 class Socket {
  constructor(url,protocols){this.url=url;this.protocols=protocols;sockets.push(this);createdResolve(this)}
  close(){this.closed=true;this.onclose?.()}
  deliver(type,revision){return this.onmessage({data:JSON.stringify({type,revision})})}
 }
 const b=await client(t,{server,socketClass:Socket})
 t.after(()=>b.run('stopRealtime(true)'))
 await prepareWorkspace(a)
 b.run('render=()=>{}; authScreen=()=>{}')
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 const socket=await created
 assert.equal(socket.url,'wss://example.test/api/live')
 assert.equal(socket.protocols[0],'odak-sync-v1')
 assert.equal(socket.protocols[1],server.tokenA)
 assert.deepEqual(b.intervals.map(x=>x.ms),[1000])
 const base=b.fetchCount()
 await socket.deliver('ready',1)
 assert.equal(b.fetchCount(),base)
 await b.events['window:focus'][0]()
 await b.events['window:online'][0]()
 assert.equal(b.fetchCount(),base)
 await a.run('db.timer.start=Date.now(); save()')
 await socket.deliver('change',2)
 assert.equal(b.run('db.timer.start'),a.run('db.timer.start'))
 assert.equal(b.fetchCount(),base+1)
 await socket.deliver('change',2)
 assert.equal(b.fetchCount(),base+1)
 b.run('dlg.open=true')
 await a.run('pause(); save()')
 await socket.deliver('change',3)
 assert.equal(b.fetchCount(),base+1)
 b.run('dlg.open=false')
 await b.run('syncWake()')
 assert.equal(b.run('db.timer.start'),0)
 assert.equal(b.fetchCount(),base+2)
 // The writer must ignore its own notification, even when it arrives before the write response.
 let released,started
 const waiting=new Promise(r=>started=r),blocked=new Promise(r=>released=r)
 b.setFetch(async(path,init)=>{
  const response=await apiHandler(new Request(host+path,init),b.env,{jwks:b.jwks})
  if(requestAction(init)==='save'){started();await blocked}
  return response
 })
 const saving=b.run('db.timer.start=Date.now();save()')
 await waiting
 await socket.deliver('change',4)
 released();await saving
 assert.equal(b.run('revision'),4)
 assert.equal(b.fetchCount(),base+3)
 b.document.hidden=true
 b.events['document:visibilitychange'][0]()
 assert.equal(socket.closed,true)
 await a.run('pull()')
 await a.run('pause();save()')
 b.document.hidden=false
 const reopened=new Promise(r=>createdResolve=r)
 b.events['document:visibilitychange'][0]()
 const next=await reopened
 assert.notEqual(next,socket)
 await next.deliver('ready',5)
 assert.equal(b.run('revision'),5)
 assert.equal(b.run('db.timer.start'),0)
 assert.equal(b.fetchCount(),base+4)
})
test('Sürekli 409 güvenli sayıda tekrar edilir, taslak korunur',async t=>{
 const c=await client(t)
 await prepareWorkspace(c)
 const old=await c.run('packState(JSON.stringify(seed()))')
 let writes=0,reads=0
 c.setFetch(async(_path,init)=>{
  if(requestAction(init)==='save'){writes++;return Response.json({}, {status:409})}
  reads++;return binaryResponse(old,1)
 })
 await c.run('db.name="Yerel"; save()')
 assert.equal(writes,4);assert.equal(reads,3)
 assert.equal(c.run('dirty'),true);assert.equal(c.run('conflict'),true)
 assert.equal(c.storage.size,1)
 c.run('clearRetry()')
})
test('Bulutta silinmiş hesap yeniden oluşturulmaz, taslak korunur',async t=>{
 const server=await fixture(t),c=await client(t,{server})
 await prepareWorkspace(c)
 await server.call({action:'remove',revision:1})
 await c.run('db.name="Yerel"; save()')
 assert.equal(c.run('db.name'),'Yerel')
 assert.equal(c.run('dirty'),true)
 assert.equal(c.storage.size,1)
 assert.equal((await server.call({action:'read'})).status,404)
})
test('İstemci ağ ve hesap hatalarını Türkçe eşler',async t=>{
 const c=await client(t)
 await assert.rejects(c.run('api("read")'),/Hesap kaydı bulunamadı/)
 c.setFetch(async()=>{throw new TypeError('Failed to fetch')})
 await assert.rejects(c.run('api("read")'),/Odak sunucusuna bağlanılamadı/)
 assert.equal(c.run('dirty'),false)
})
test('Manuel yedek aktarımı ve arşiv kurtarma arayüzü kaldırıldı',async t=>{
 const c=await client(t)
 assert.equal(c.run('typeof restore'),'undefined')
 assert.equal(c.run('typeof archiveOptions'),'undefined')
 assert.equal(c.run('typeof restoreSelected'),'undefined')
 assert.equal(c.run('typeof backup'),'undefined')
 const profile=readFileSync(new URL('./profile.js',import.meta.url),'utf8')
 assert.doesNotMatch(profile,/Veri yedeği|Yedek indir|Yedek yükle|Eski başlangıç verileri/)
})
test('Silinen hesap oturumu temizlenir ve zamanlayıcı tekrar oluşturmaz',async t=>{
 const c=await client(t)
 let exists=false
 c.setFetch(async(_path,init)=>{
  const action=requestAction(init)
  if(action==='save'){exists=true;return Response.json({revision:1})}
  if(action==='remove'){exists=false;return Response.json({})}
  return exists?binaryResponse(packRaw(),1):Response.json({}, {status:404})
 })
 await c.run(`(async()=>{db=seed(); await api('save',await packBytes(JSON.stringify(db)),0).then(r=>revision=r.revision)})()`)
 await c.run('(async()=>{await api("remove"); logout()})()')
 assert.equal(c.run('db'),null)
 assert.equal(c.run('typeof cipher'),'undefined')
 const before=c.fetchCount()
 for(const timer of c.intervals)await timer.fn()
 await c.events['window:online'][0]()
 await c.events['document:visibilitychange'][0]()
 assert.equal(c.fetchCount(),before)
 assert.equal(exists,false)
})
async function prepareWorkspace(c){
 await c.run('packBytes(JSON.stringify(seed())).then(content=>api("save",content,0))')
 c.run('render=()=>{}; authScreen=()=>{}')
 await c.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(c.run('revision'),1)
}
test('Çevrimdışı düzenleme sıkıştırılmış diskte kalır, yeni sekmede aynı hesapla gönderilir',async t=>{
 const server=await fixture(t),storage=new Map(),c=await client(t,{server,storage})
 await prepareWorkspace(c)
 c.setFetch(async()=>{throw new TypeError('offline')})
 await c.run('db.name="Yerel Taslak 123"; save()')
 assert.equal(c.run('dirty'),true)
 assert.equal(c.run('durableVersion===draftVersion'),true)
 assert.equal(storage.size,1)
 assert.ok(![...storage.values()][0].includes('Yerel Taslak 123'))
 const other=await client(t,{server,storage,uid:'uid-student-b'})
 other.run('render=()=>{}; setupProfile=()=>{}; authScreen=()=>{}')
 await other.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(other.run('db'),undefined)
 assert.equal(storage.size,1)
 const reopened=await client(t,{server,storage})
 reopened.run('render=()=>{}; authScreen=()=>{}')
 await reopened.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(reopened.run('db.name'),'Yerel Taslak 123')
 assert.equal(reopened.run('dirty'),false)
 assert.equal(reopened.run('revision'),2)
 assert.equal(storage.size,0)
})
test('Yerel saklama başarısızsa kapanma uyarısı kalır, çevrimiçi yazma yine denenir',async t=>{
 const c=await client(t)
 await prepareWorkspace(c)
 c.failStorage(true);c.setFetch(async()=>{throw new TypeError('offline')})
 await c.run('db.name="Test"; save()')
 let warned=false
 c.events['window:beforeunload'][0]({preventDefault(){warned=true}})
 assert.equal(warned,true)
 assert.equal(c.run('dirty'),true)
 assert.equal(c.storage.size,0)
 c.setFetch(async(_path,init)=>apiHandler(new Request(host+_path,init),{...c.env},{jwks:c.jwks}))
 await c.run('push()')
 assert.equal(c.run('dirty'),false)
 assert.equal(c.run('revision'),2)
})
test('İstek sürerken yeni düzenleme de sıkıştırılmış saklanır ve iki revizyonla yazılır',async t=>{
 const c=await client(t)
 await prepareWorkspace(c)
 let release,started
 const waiting=new Promise(r=>started=r),blocked=new Promise(r=>release=r)
 let calls=0
 c.setFetch(async(path,init)=>{
  if(requestAction(init)==='save'&&++calls===1){started();await blocked}
  return apiHandler(new Request(host+path,init),c.env,{jwks:c.jwks})
 })
 const first=c.run('db.name="Birinci"; save()')
 await waiting
 await c.run('db.name="İkinci"; save(); draftTail')
 assert.equal(c.run('dirty'),true)
 assert.equal(c.run('durableVersion===draftVersion'),true)
 assert.equal((await c.run('readDraft(draftKey)')).local.name,'İkinci')
 release();await first
 assert.equal(c.run('revision'),3)
 assert.equal((await c.run('api("read").then(r=>unpackState(r.content))')).name,'İkinci')
 assert.equal(c.storage.size,0)
})
test('İki cihaz aynı gün farklı görev ekler: 409 otomatik birleşir ve iki cihaz da aynı bulut kaydını alır',async t=>{
 const server=await fixture(t),a=await client(t,{server}),b=await client(t,{server})
 await prepareWorkspace(a)
 b.run('render=()=>{}; authScreen=()=>{}')
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 a.setFetch(async()=>{throw Error('offline')})
 await a.run('db.tasks.push({id:"a",name:"Matematik",d:now(),done:false}); save()')
 await b.run('db.tasks.push({id:"b",name:"Türkçe",d:now(),done:false}); save()')
 assert.equal(a.storage.size,1)
 a.setFetch((path,init)=>apiHandler(new Request(host+path,init),a.env,{jwks:a.jwks}))
 await a.events['window:online'][0]()
 assert.equal(a.run('dirty'),false);assert.equal(a.run('conflict'),false)
 assert.equal(a.run('revision'),3);assert.equal(a.storage.size,0)
 await b.run('pull()')
 assert.equal(b.run('db.tasks.map(t=>t.id).sort().join(",")'),'a,b')
 assert.equal(a.run('db.tasks.map(t=>t.id).sort().join(",")'),'a,b')
 assert.equal(b.run('revision'),3)
})
test('Aynı alan çakışması seçim gerektirmez: bulut alanı ve bağımsız yerel alan korunur',async t=>{
 const server=await fixture(t),a=await client(t,{server}),b=await client(t,{server})
 await prepareWorkspace(a);b.run('render=()=>{}; authScreen=()=>{}')
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 await b.run('db.name="Bulut"; save()')
 await a.run('db.name="Yerel"; db.theme="mars"; save()')
 assert.equal(a.run('dirty'),false);assert.equal(a.run('conflict'),false)
 assert.equal(a.run('revision'),3);assert.equal(a.storage.size,0)
 const data=await a.run('api("read").then(r=>unpackState(r.content))')
 assert.equal(data.name,'Bulut');assert.equal(data.theme,'mars')
 assert.equal(a.run('typeof resolveConflict'),'undefined')
})
test('Açık düzenleme formu sırasında çakışma bekler, kapatılınca birleşir',async t=>{
 const server=await fixture(t),a=await client(t,{server}),b=await client(t,{server})
 await prepareWorkspace(a);b.run('render=()=>{}; authScreen=()=>{}')
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 await b.run('db.theme="mars"; save()')
 await a.run('dlg.open=true; db.name="Yerel"; save()')
 assert.equal(a.run('dirty'),true);assert.equal(a.run('conflict'),true)
 assert.equal(a.run('db.name'),'Yerel')
 await a.run('dlg.open=false; push()')
 assert.equal(a.run('dirty'),false);assert.equal(a.run('db.theme'),'mars')
 assert.equal(a.run('db.name'),'Yerel')
})
test('Birden çok çevrimdışı taslak aynı hesap açıldığında seçimsiz birleşir',async t=>{
 const server=await fixture(t),storage=new Map(),a=await client(t,{server,storage}),b=await client(t,{server,storage})
 await prepareWorkspace(a);b.run('render=()=>{}; authScreen=()=>{}')
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 for(const c of [a,b])c.setFetch(async()=>{throw Error('offline')})
 await a.run('db.tasks.push({id:"a",name:"A",done:false}); save()')
 await b.run('db.tasks.push({id:"b",name:"B",done:false}); save()')
 assert.equal(storage.size,2)
 const reopened=await client(t,{server,storage})
 reopened.run('render=()=>{}; authScreen=()=>{}')
 await reopened.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(reopened.run('db.tasks.map(t=>t.id).sort().join(",")'),'a,b')
 assert.equal(reopened.run('dirty'),false);assert.equal(storage.size,0)
})
test('Eski hesabın bekleyen isteği yeni hesap oturumuna uygulanmaz',async t=>{
 const server=await fixture(t),c=await client(t,{server})
 await prepareWorkspace(c)
 let release,started
 const waiting=new Promise(r=>started=r),blocked=new Promise(r=>release=r)
 c.setFetch(async(path,init)=>{
  if(requestAction(init)==='save'){started();await blocked}
  return apiHandler(new Request(host+path,init),c.env,{jwks:c.jwks})
 })
 const first=c.run('db.name="Eski hesap"; save()')
 await waiting
 c.changeUser({uid:'uid-student-b',emailVerified:true})
 c.run('logout("",false); setupProfile=()=>{}')
 await c.run('openFirebaseWorkspace(currentFirebaseUser())')
 release();await first
 assert.equal(c.run('workspaceUid'),'uid-student-b')
 assert.equal(c.run('revision'),0)
 assert.equal(c.run('db'),null)
 assert.equal((await server.call({action:'read'},{},server.tokenB)).status,404)
 assert.equal(c.storage.size,1)
})
test('Aynı gün bağımsız çalışma kayıtları, denemeler, düzenlemeler ve silme birleşir',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b=seed();b.tasks=[{id:'modify',name:'Eski',done:false},{id:'delete',name:'Sil',done:false}]
  const l=cloneState(b),r=cloneState(b)
  l.tests.push({id:'left-test'});r.tests.push({id:'right-test'})
  l.sessions.push({id:'left',d:'2026-12-19',ms:60000});r.sessions.push({id:'right',d:'2026-12-19',ms:60000})
  l.tasks[0].name='Yeni';r.tasks[0].done=true
  l.tasks.pop();r.tasks[1].name='Düzenlenen'
  return mergeSnapshots(b,l,r)
 })()`)
 assert.equal(result.sessions.length,2);assert.equal(result.tests.length,2)
 assert.equal(result.tasks.length,1);assert.equal(result.tasks[0].name,'Yeni');assert.equal(result.tasks[0].done,true)
})
test('Kaynak testlerini işaretleme ve geri alma aynı kayıtta birleşir',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b=seed();b.books=[{id:'book',name:'Kaynak',outline:[{id:'line',name:'Konu',total:5,n:1,marks:[1]}],total:5,n:1}]
  const l=cloneState(b),r=cloneState(b)
  l.books[0].outline[0].marks=[2];r.books[0].outline[0].marks=[1,3]
  return mergeSnapshots(b,l,r)
 })()`)
 assert.equal(result.books[0].outline[0].marks.join(','),'2,3')
 assert.equal(result.books[0].n,2)
})
test('Aynı kronometre iki kez bitirilmez ve eski kronometre yeniden başlamaz',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b=seed();b.timer={s:19,start:100,parts:[]}
  const l=cloneState(b),r=cloneState(b)
  l.sessions.push({id:'left',timerRun:'timer:100',d:'2026-12-19',ms:1000})
  r.sessions.push({id:'right',timerRun:'timer:100',d:'2026-12-19',ms:2000})
  l.timer=zero();r.timer={s:19,start:200,parts:[[100,150]]}
  return mergeSnapshots(b,l,r)
 })()`)
 assert.equal(result.sessions.length,1);assert.equal(result.sessions[0].id,'right')
 assert.equal(result.timer.start,0);assert.equal(result.timer.parts.length,0)
})
test('Bağımsız yeni kronometre önceki oturumun tamamlanmasıyla silinmez',async t=>{
 const c=await client(t)
 assert.equal(c.run(`(()=>{const b=seed(),l=cloneState(b),r=cloneState(b);l.timer={s:19,start:200,parts:[]};r.sessions.push({id:'previous',timerRun:'timer:100',d:'2026-12-19',ms:1000});return mergeSnapshots(b,l,r).timer.start})()`),200)
})
test('Bozuk bekleyen kayıt korunur, bulut verisinin üzerine yazılmaz',async t=>{
 const server=await fixture(t),storage=new Map(),c=await client(t,{server,storage})
 await prepareWorkspace(c)
 c.setFetch(async()=>{throw Error('offline')})
 await c.run('db.name="Bekleyen"; save()')
 const key=[...storage.keys()][0];storage.set(key,'broken')
 const reopened=await client(t,{server,storage})
 reopened.run('render=()=>{}; authScreen=()=>{}')
 await reopened.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(reopened.run('db'),null)
 assert.equal(storage.get(key),'broken')
 assert.equal((await server.call({action:'read'})).headers.get('x-odak-revision'),'1')
})
test('Sunucu kaydı alıp yanıt kaybolursa yeniden açılış gereksiz yazma yapmaz',async t=>{
 const server=await fixture(t),storage=new Map(),c=await client(t,{server,storage})
 await prepareWorkspace(c)
 c.setFetch(async(path,init)=>{await apiHandler(new Request(host+path,init),c.env,{jwks:c.jwks});throw Error('response lost')})
 await c.run('db.name="Kaydedilen"; save()')
 assert.equal(storage.size,1)
 const reopened=await client(t,{server,storage})
 reopened.run('render=()=>{}; authScreen=()=>{}')
 await reopened.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(reopened.run('revision'),2)
 assert.equal(reopened.run('db.name'),'Kaydedilen')
 assert.equal(reopened.run('dirty'),false)
 assert.equal(storage.size,0)
})
test('Onayı kaybolan yazmadan sonra bulutta silinen kaydı eski taslak geri getirmez',async t=>{
 const server=await fixture(t),storage=new Map(),a=await client(t,{server,storage}),b=await client(t,{server})
 await prepareWorkspace(a)
 a.setFetch(async(path,init)=>{await apiHandler(new Request(host+path,init),a.env,{jwks:a.jwks});throw Error('response lost')})
 await a.run('db.tasks.push({id:"removed",name:"Geçici",done:false}); save()')
 assert.equal(storage.size,1)
 b.run('render=()=>{}; authScreen=()=>{}')
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 await b.run('db.tasks=[]; save()')
 const reopened=await client(t,{server,storage})
 reopened.run('render=()=>{}; authScreen=()=>{}')
 await reopened.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(reopened.run('db.tasks.length'),0)
 assert.equal(reopened.run('revision'),3)
 assert.equal(storage.size,0)
})
test('Bulut hesabı silinmişse bekleyen taslak otomatik olarak yeniden hesap oluşturmaz',async t=>{
 const server=await fixture(t),storage=new Map(),c=await client(t,{server,storage})
 await prepareWorkspace(c)
 c.setFetch(async()=>{throw Error('offline')})
 await c.run('db.name="Bekleyen"; save()')
 await server.call({action:'remove',revision:1})
 const reopened=await client(t,{server,storage})
 reopened.run('render=()=>{}; authScreen=()=>{}; setupProfile=()=>{throw Error("should not recreate")}')
 await reopened.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(reopened.run('db'),null)
 assert.equal(storage.size,1)
 assert.equal((await server.call({action:'read'})).status,404)
})
test('Güvenilen cihaz anahtarsız sıkıştırılmış kayıt saklar; tamamen kapatılıp internet olmadan tekrar açılır',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 await a.run('db.tasks.push({id:"first",name:"Çevrimiçi görev",s:1,min:30,d:now(),done:false}); save()')
 assert.equal(a.run('offlineCacheReady'),true)
 const retained=[...offlineRecords.values()][0]
 assert.equal(retained.format,2)
 assert.equal('key' in retained,false)
 assert.ok(!retained.content.includes('Çevrimiçi görev'))
 // No Firebase user or network is available in the new runtime.
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 b.run('render=()=>{}; authScreen=()=>{}')
 assert.equal(b.run('offlineOnly'),true)
 assert.equal(b.run('db.tasks[0].name'),'Çevrimiçi görev')
 assert.equal(b.fetchCount(),0)
 await b.run('db.tasks.push({id:"second",name:"Çevrimdışı görev",s:1,min:30,d:now(),done:false}); save()')
 assert.equal(b.run('dirty'),true);assert.equal(b.fetchCount(),0)
 const c=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await c.run('offlineOpening')
 c.run('render=()=>{}; authScreen=()=>{}')
 assert.equal(c.run('db.tasks.map(x=>x.id).join(",")'),'first,second')
 assert.equal(c.fetchCount(),0)
 // Another device edits while the first device is offline.
 const d=await client(t,{server})
 d.run('render=()=>{}; authScreen=()=>{}')
 await d.run('openFirebaseWorkspace(currentFirebaseUser())')
 await d.run('db.tasks.push({id:"third",name:"Diğer cihaz",s:1,min:30,d:now(),done:false}); save()')
 c.changeUser({uid:'uid-student-a',emailVerified:true})
 c.navigator.onLine=true
 await c.events['window:online'][0]()
 assert.equal(c.run('offlineOnly'),false);assert.equal(c.run('dirty'),false)
 assert.equal(c.run('db.tasks.map(x=>x.id).sort().join(",")'),'first,second,third')
 assert.equal(c.run('revision'),4)
 assert.equal([...storage.keys()].filter(k=>k.startsWith('odak.pending.')).length,0)
})
test('Oturumu açık tutmayan cihaz ve hiç giriş yapılmamış cihaz çevrimdışı hesap açamaz',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 await prepareWorkspace(a)
 assert.equal(offlineRecords.size,0)
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 assert.equal(b.run('!!db'),false);assert.equal(b.fetchCount(),0)
})
test('Eski kalıcı Firebase oturumu ek ayar olmadan çevrimdışı hazırlanır, geçici oturum hazırlanmaz',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 const key=a.run("'firebase:authUser:'+OD_FIREBASE_CONFIG.apiKey+':[DEFAULT]'")
 storage.set(key,'synthetic-test-marker')
 // Construct a real stored workspace before reopening the legacy login.
 await prepareWorkspace(a)
 assert.equal(await a.run('firebaseRememberedSession(currentFirebaseUser())'),true)
 assert.equal(a.run('offlineCacheReady'),true)
 assert.equal(a.run('offlineAccess().uid'),'uid-student-a')
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 assert.equal(b.run('offlineOnly'),true)
 const temporary=new Map([[key,'synthetic-test-marker']])
 const c=await client(t,{server,storage:temporary,sessionRecords:new Map([[key,'synthetic-session']])})
 c.run('render=()=>{};authScreen=()=>{}')
 await c.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(c.run('offlineAccess()'),null)
 assert.equal(c.run('offlineCacheReady'),false)
 const migrated=await client(t,{server,authKeys:new Set([key])})
 migrated.run('render=()=>{};authScreen=()=>{}')
 await migrated.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(migrated.run('offlineCacheReady'),true)
 assert.equal(migrated.run('offlineAccess().uid'),'uid-student-a')
})
test('Beş ana menü, Çalışma alt sekmeleri, eski bağlantılar ve Gruplar ekranı',async t=>{
 const c=await client(t)
 assert.deepEqual(Array.from(c.run('Object.keys(nav)')),['bugun','calisma','istatistik','planlayici','gruplar'])
 for(const [hash,section] of [['#calisma','kaynaklar'],['#calisma/kaynaklar','kaynaklar'],['#calisma/tekrarlar','planlayici'],['#calisma/denemeler','denemeler'],['#denemeler','denemeler'],['#tekrarlar','planlayici'],['#kaynaklar','kaynaklar'],['#planlayici','planlayici'],['#gruplar','gruplar'],['#bilinmeyen','bugun']]){
  assert.equal(c.run('routePage('+JSON.stringify(hash)+')'),section)
  if(['kaynaklar','denemeler'].includes(section))assert.equal(c.run('activeNav('+JSON.stringify(section)+')'),'calisma')
 }
 const tabs=c.run('studyTabs("kaynaklar")')
 assert.match(tabs,/href="#calisma\/kaynaklar" class="selected" aria-current="page"/)
 assert.doesNotMatch(tabs,/tekrarlar/)
 assert.match(tabs,/href="#calisma\/denemeler"/)
 assert.match(c.run('groupsPage()'),/Gruplar/)
 assert.match(c.run('groupsPage()'),/0 \/ 3/)
 assert.match(c.run('groupsPage()'),/Gruplarım|Keşfet|Davet/)
})
test('Kaynaklı hesap doğrudan Çalışma sayfasında açılır ve menü geçişinde kaynak kartları çizilir',async t=>{
 const server=await fixture(t),a=await client(t,{server})
 await a.run(`(async()=>{
  const next=seed()
  next.books=[{id:id(),name:'Deneme kaynağı',s:19,unit:'test',n:0,total:2,outline:[{id:id(),name:'Genel',chapter:'',flat:true,n:0,total:2}]}]
  await api('save',await packBytes(JSON.stringify(next)),0)
 })()`)
 const b=await client(t,{server})
 // Simulate the details element present in a non-empty rendered resource list.
 b.run(`location.hash='#calisma/kaynaklar';tick=()=>{}
  window.part={dataset:{part:'book'},open:false,querySelector:()=>null}
  main.querySelectorAll=selector=>selector==='details[data-part]'?[window.part]:selector==='details[data-part][open]'&&window.part.open?[window.part]:[]`)
 await b.authResult()
 assert.equal(b.run('db?.books.length'),1)
 assert.equal(b.run('revision'),1)
 assert.match(b.run('main.innerHTML'),/Deneme kaynağı/)
 b.run('location.hash="#gruplar";render();location.hash="#calisma";render()')
 assert.match(b.run('main.innerHTML'),/Deneme kaynağı/)
 b.run('window.part.open=true;render()')
 assert.equal(b.run('window.part.open'),true)
})
test('Planlayıcı mevcut görevleri tarihe göre gösterir ve yeni görev seçili günü kullanır',async t=>{
 const c=await client(t)
 c.run('db=seed(); db.track="EA"; planDate="2026-12-20"; db.tasks=[{id:"task-a",name:"Seçili görev",d:planDate,s:19,min:30,done:false},{id:"task-b",name:"Gelecek görev",d:"2099-01-01",s:19,min:15,done:false}]; db.topics=[{id:"topic-a",s:0,name:"Seçili tekrar",reviewDates:[planDate],checks:[false]},{id:"topic-b",s:0,name:"Gelecek tekrar",reviewDates:["2099-01-01"],checks:[false]}]')
 const before=c.run('JSON.stringify(db)')
 const html=c.run('planner()')
 assert.match(html,/Seçili görev/)
 assert.match(html,/Seçili tekrar/)
 assert.doesNotMatch(html,/Gelecek görev/)
 assert.doesNotMatch(html,/Gelecek tekrar/)
 assert.match(html,/data-act="plan-day:2026-12-20" aria-pressed="true"/)
 assert.match(html,/data-act="plan-task"/)
 assert.match(html,/data-act="plan-review"/)
 assert.match(html,/Tekrarlar/)
 assert.ok(html.indexOf('Rutin ekle')<html.indexOf('Tekrar ekle')&&html.indexOf('Tekrar ekle')<html.indexOf('Görev ekle'))
 assert.equal(c.run('JSON.stringify(db)'),before)
 c.run('edit=(a,k,preset)=>window.chosen=preset.d; act("plan-task")')
 assert.equal(c.run('window.chosen'),'2026-12-20')
 c.run('edit=(a,k,preset)=>window.reviewDay=preset.d; act("plan-review")')
 assert.equal(c.run('window.reviewDay'),'2026-12-20')
 c.run('render=()=>{};act("plan-shift","1")')
 assert.equal(c.run('planDate'),'2027-01-01')
})
test('Çevrimdışı çıkış cihaz erişimini iptal eder, bekleyen sıkıştırılmış düzenlemeyi silmez',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 b.run('render=()=>{};authScreen=()=>{}')
 await b.run('db.name="Bekleyen"; save()')
 b.run('logout("Çıkış")')
 assert.equal(b.run('offlineAccess()'),null)
 assert.equal(b.run('pendingSignout()'),true)
 assert.equal([...storage.keys()].filter(k=>k.startsWith('odak.pending.')).length,1)
 const c=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await c.run('offlineOpening')
 assert.equal(c.run('!!db'),false)
})
test('Farklı kullanıcı çevrimdışı cache açamaz veya eski hesabın taslaklarını gönderemez',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 const b=await client(t,{server,storage,offlineRecords,uid:'uid-student-b',offline:true})
 await b.run('offlineOpening')
 assert.equal(b.run('!!db'),false);assert.equal(b.fetchCount(),0)
})
test('Bulutta silinen hesap çevrimdışı yeniden bağlantıda kilitlenir, taslak saklanır ve hesap yaratılmaz',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 b.run('render=()=>{};authScreen=()=>{}')
 await b.run('db.name="Bekleyen"; save()')
 await server.call({action:'remove',revision:1})
 b.changeUser({uid:'uid-student-a',emailVerified:true});b.navigator.onLine=true
 await b.events['window:online'][0]()
 assert.equal(b.run('!!db'),false)
 assert.equal(b.run('offlineAccess()'),null)
 assert.equal([...storage.keys()].filter(k=>k.startsWith('odak.pending.')).length,1)
 assert.equal((await server.call({action:'read'})).status,404)
})
test('Çevrimdışı açılışta aynı taslak tekrar tekrar kopyalanmaz',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 b.run('render=()=>{};authScreen=()=>{}')
 await b.run('db.name="Yerel"; save()')
 const keys=[...storage.keys()].filter(k=>k.startsWith('odak.pending.'))
 for(let i=0;i<3;i++){
  const c=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
  await c.run('offlineOpening')
  assert.equal(c.run('db.name'),'Yerel')
  assert.deepEqual([...storage.keys()].filter(k=>k.startsWith('odak.pending.')),keys)
 }
})
test('Bağlantı açık görünse bile sunucu erişilemiyorsa güvenilen hesap cihaz kaydından açılır',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 await a.run('db.name="Son bulut kaydı"; save()')
 const b=await client(t,{server,storage,offlineRecords})
 b.run('render=()=>{};authScreen=()=>{}')
 b.setFetch(async()=>{throw Error('network unavailable')})
 await b.run('openFirebaseWorkspace(currentFirebaseUser())')
 assert.equal(b.run('offlineOnly'),true)
 assert.equal(b.run('db.name'),'Son bulut kaydı')
})
test('Eski sekmenin geciken cihaz kaydı daha yeni onaylı revizyonu ezemez',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 await a.run('db.name="Yeni"; save()')
 await a.run('cacheOfflineBase(seed(),1,sessionId,workspaceUid)')
 assert.equal([...offlineRecords.values()][0].revision,2)
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 assert.equal(b.run('db.name'),'Yeni')
})
test('Bozuk çevrimdışı cache hesap oluşturmaz ve API çağrısı yapmaz',async t=>{
 const server=await fixture(t),storage=new Map(),offlineRecords=new Map()
 const a=await client(t,{server,storage,offlineRecords})
 a.run('setOfflineAccess(currentFirebaseUser().uid,true)')
 await prepareWorkspace(a)
 const [key,cache]=[...offlineRecords.entries()][0]
 offlineRecords.set(key,{...cache,content:'broken'})
 const b=await client(t,{server,storage,offlineRecords,uid:null,offline:true})
 await b.run('offlineOpening')
 assert.equal(b.run('!!db'),false);assert.equal(b.fetchCount(),0)
 assert.equal((await server.call({action:'read'})).headers.get('x-odak-revision'),'1')
})
function serviceWorker(t,{failInstall=false,offline=false}={}){
 const listeners={},data=new Map(),deleted=[],requests=[],cacheNames=['odak-shell-old']
 const key=request=>request instanceof URL?request.href:new URL(typeof request==='string'?request:request.url,host).href
 const makeCache=()=>({
  async addAll(paths){
   if(failInstall)throw Error('cache write failed')
   for(const path of paths){assert.match(path.integrity,/^sha256-/);data.set(key(path),new Response('shell'))}
  },
  async put(request,response){data.set(new URL(request.url).href,response)},
  async match(request){return data.get(key(request))}
 })
 const caches={
  async open(name){if(!cacheNames.includes(name))cacheNames.push(name);return makeCache()},
  async keys(){return cacheNames.slice()},
  async delete(name){deleted.push(name);const i=cacheNames.indexOf(name);if(i>=0)cacheNames.splice(i,1);return true},
  async match(request){return data.get(key(request))}
 }
 const self={location:{origin:host},clients:{claim:async()=>{}},skipWaiting(){},addEventListener:(name,fn)=>{listeners[name]=fn}}
 const fetch=async request=>{requests.push(request.url);if(offline)throw Error('offline');return new Response('fresh',{status:200})}
 const context=vm.createContext({self,caches,fetch,URL,Promise,Request,Response,AbortSignal})
 vm.runInContext(readFileSync(new URL('./service-worker.js',import.meta.url),'utf8'),context)
 return {listeners,data,deleted,requests,cacheNames}
}
test('Service worker yalnız sabit uygulama kabuğunu yönetir ve API isteklerini atlar',async t=>{
 const sw=serviceWorker(t)
 let install
 sw.listeners.install({waitUntil(p){install=p}})
 await install
 assert.ok(sw.data.has(host+'/'))
 assert.equal([...sw.data.keys()].some(url=>url.includes('/api/')),false)
 let apiIntercepted=false
 sw.listeners.fetch({request:new Request(host+'/api/cloud',{method:'POST'}),respondWith(){apiIntercepted=true}})
 assert.equal(apiIntercepted,false)
 let navigation
 sw.listeners.fetch({request:{method:'GET',url:host+'/',mode:'navigate'},respondWith(p){navigation=p}})
 assert.equal(await (await navigation).text(),'fresh')
 assert.equal(sw.requests.length,1)
 const offline=serviceWorker(t,{offline:true})
 let offlineInstall
 offline.listeners.install({waitUntil(p){offlineInstall=p}})
 await offlineInstall
 let fallback
 offline.listeners.fetch({request:{method:'GET',url:host+'/',mode:'navigate'},respondWith(p){fallback=p}})
 assert.equal(await (await fallback).text(),'shell')
})
test('Service worker sürüm kimliği HTML meta etiketiyle eşleşir',t=>{
 const sw=serviceWorker(t)
 let version
 sw.listeners.message({data:{type:'GET_RELEASE'},ports:[{postMessage(value){version=value.release}}]})
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 assert.equal(version,html.match(/<meta name="odak-release" content="([^"]+)">/)[1])
 assert.match(version,/^odak-shell-[a-f0-9]{16}$/)
})
test('HTML betik ve stil URL sürümleri gerçek dosya içeriğinden üretilir',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const worker=readFileSync(new URL('./service-worker.js',import.meta.url),'utf8')
 const matches=[...html.matchAll(/(?:src|href)="\/([\w.-]+\.(?:js|css))\?v=([a-f0-9]{16})"/g)]
 assert.ok(matches.length>=15)
 for(const [_,file,version] of matches){
  assert.equal(version,createHash('sha256').update(readFileSync(new URL('./'+file,import.meta.url))).digest('hex').slice(0,16))
  assert.ok(worker.includes("'/"+file+'?v='+version+"'"))
 }
})
test('Service worker başarısız precache sırasında eski sürümü bırakır',async t=>{
 const sw=serviceWorker(t,{failInstall:true})
 let install
 sw.listeners.install({waitUntil(p){install=p}})
 await assert.rejects(install,/cache write failed/)
 assert.equal(sw.deleted.length,1)
 assert.match(sw.deleted[0],/^odak-shell-[a-f0-9]{16}$/)
 assert.deepEqual(sw.cacheNames,['odak-shell-old'])
})
function pwaClient({ua='iPhone',standalone=false,storage=new Map(),session=new Map(),release='odak-shell-current',controller=null,waiting=null,secure=false}={}){
 const events={},nodes=new Map(),attributes=new Map(),reloads=[]
 const makeNode=name=>{
  if(nodes.has(name))return nodes.get(name)
  const node={innerHTML:'',hidden:false,disabled:false,onclick:null,children:[],
   setAttribute(key,value){attributes.set(name+':'+key,value);if(key==='hidden')this.hidden=true},
   removeAttribute(key){attributes.delete(name+':'+key);if(key==='hidden')this.hidden=false},
   querySelector:selector=>makeNode(name+' '+selector)}
  nodes.set(name,node);return node
 }
 const gate=makeNode('#gate'),notice=makeNode('#pwa-update'),inside=makeNode('#inside'),dialog=makeNode('dialog')
 dialog.open=false;dialog.showModal=()=>{dialog.open=true};dialog.close=()=>{dialog.open=false}
 for(const root of [gate,dialog]){
  const original=root.querySelector
  root.querySelector=selector=>{
   const tag=root.innerHTML.match(new RegExp('<[^>]+id="'+selector.slice(1)+'"[^>]*>'))?.[0]
   if(!tag)return null
   const node=original(selector)
   node.getAttribute=key=>tag.match(new RegExp(key+'="([^"]*)"'))?.[1]??null
   return node
  }
 }
 notice.hidden=true
 const document={readyState:'loading',hidden:false,querySelector:selector=>selector==='#gate'?gate:selector==='#pwa-update'?notice:selector==='#inside'?inside:selector==='dialog'?dialog:selector==='meta[name="odak-release"]'?{getAttribute:()=>release}:selector==='.install-screen'&&gate.innerHTML.includes('install-screen')?gate:null,
  addEventListener:(name,fn)=>{events['document:'+name]=fn}}
 const window={__messages:[],addEventListener:(name,fn)=>{events['window:'+name]=fn}}
 const registration={waiting,update:async()=>{},addEventListener:(name,fn)=>{events['registration:'+name]=fn}}
 const serviceWorker={controller,register:async()=>registration,addEventListener:(name,fn)=>{events['worker:'+name]=fn}}
 const context=vm.createContext({document,window,dlg:dialog,navigator:{userAgent:ua,platform:'iPhone',maxTouchPoints:5,standalone:false,serviceWorker,onLine:true},
  matchMedia:()=>({matches:standalone}),localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},sessionStorage:{getItem:key=>session.get(key)||null,setItem:(key,value)=>session.set(key,value)},
  isSecureContext:secure,location:{reload(){reloads.push(true)}},setTimeout,clearTimeout,setInterval(){},URL,MessageChannel})
 vm.runInContext(readFileSync(new URL('./pwa.js',import.meta.url),'utf8'),context)
 return {run:source=>vm.runInContext(source,context),events,gate,dialog,notice,nodes,storage,reloads,window,serviceWorker,registration}
}
test('Kurulum ekranı bir kez görünür, tarayıcı yeniden açıldığında hatırlanır ve standalone’da gizlenir',async t=>{
 const p=pwaClient()
 assert.equal(p.run('maybeShowInstallScreen(()=>{})'),true)
 assert.match(p.gate.innerHTML,/Odak hep yanında\./)
 assert.match(p.gate.innerHTML,/Android/);assert.match(p.gate.innerHTML,/iOS/)
 assert.doesNotMatch(p.gate.innerHTML,/Paylaş/)
 p.nodes.get('#gate #installIos').onclick()
 assert.match(p.gate.innerHTML,/Paylaş/)
 assert.match(p.gate.innerHTML,/Ana Ekrana Ekle/)
 assert.equal(p.storage.get('odak-install-dismissed'),'1')
 assert.equal(p.run('maybeShowInstallScreen(()=>{})'),false)
 assert.equal(pwaClient({storage:p.storage}).run('maybeShowInstallScreen(()=>{})'),false)
 assert.equal(pwaClient().run('maybeShowInstallScreen(()=>{})'),true)
 const legacy=pwaClient({session:new Map([['odak-install-dismissed','1']])})
 assert.equal(legacy.run('maybeShowInstallScreen(()=>{})'),false)
 assert.equal(legacy.storage.get('odak-install-dismissed'),'1')
 const installed=pwaClient({standalone:true})
 assert.equal(installed.run('maybeShowInstallScreen(()=>{})'),false)
})
test('Android kurulum olayı doğrudan yükleme düğmesini sunar',async t=>{
 const p=pwaClient({ua:'Android'})
 let prompted=false
 p.run('maybeShowInstallScreen(()=>window.continued=true)')
 p.nodes.get('#gate #installAndroid').onclick()
 p.events['window:beforeinstallprompt']({preventDefault(){},async prompt(){prompted=true},userChoice:Promise.resolve({outcome:'accepted'})})
 assert.equal(p.nodes.get('#gate #installAction').hidden,false)
 assert.equal(p.nodes.get('#gate #androidInstallNote').textContent,'Yükle’ye dokun ve onayla. Hepsi bu!')
 assert.doesNotMatch(p.gate.innerHTML,/Ana ekrana ekle/i)
 assert.match(p.gate.innerHTML,/Chrome/)
 assert.doesNotMatch(p.gate.innerHTML,/Paylaş/)
 await p.nodes.get('#gate #installAction').onclick()
 assert.equal(prompted,true)
 assert.equal(p.storage.get('odak-install-dismissed'),'1')
 assert.equal(p.window.continued,true)
})
test('Giriş yöntemleri ayrı düğmelerdir; e-posta formu seçilince açılır ve oturum tercihi korunur',async t=>{
 const c=await client(t,{uid:null,storage:new Map([['odak-install-dismissed','1']])})
 c.navigator.userAgent='Android'
 const gate=c.run('gate'),original=c.document.querySelector
 let markup='',nodes=new Map()
 const select=selector=>{
  if(!/^#[A-Za-z]+$/.test(selector))return original(selector)
  if(gate.innerHTML!==markup){markup=gate.innerHTML;nodes=new Map()}
  const tag=markup.match(new RegExp('<[^>]+id="'+selector.slice(1)+'"[^>]*>'))?.[0]
  if(!tag)return null
  if(!nodes.has(selector))nodes.set(selector,{checked:/ checked/.test(tag),elements:{email:{value:''},nickname:{value:''}}})
  return nodes.get(selector)
 }
 c.document.querySelector=select
 gate.querySelectorAll=selector=>selector==='[data-view]'&&gate.innerHTML.includes('data-view=')?
  ['signin','signup'].map(view=>({dataset:{view}})):[]
 await c.authResult(null)
 assert.match(gate.innerHTML,/id="googleBtn"/)
 assert.match(gate.innerHTML,/id="emailBtn"/)
 assert.match(gate.innerHTML,/class="soft full auth-install" id="authInstallAction"/)
 assert.doesNotMatch(gate.innerHTML,/id="entry"/)
 select('#keepAuth').checked=false
 select('#emailBtn').onclick()
 assert.match(gate.innerHTML,/id="entry"/)
 assert.match(gate.innerHTML,/data-view="signup"/)
 assert.doesNotMatch(gate.innerHTML,/id="googleBtn"/)
 assert.equal(select('#keepAuth').checked,false)
 select('#entry').elements.email.value='test@example.invalid'
 select('#forgotBtn').onclick()
 assert.match(gate.innerHTML,/Şifreni sıfırla/)
 assert.match(gate.innerHTML,/test@example.invalid/)
 select('#backSignin').onclick()
 assert.match(gate.innerHTML,/data-view="signup"/)
 assert.equal(select('#keepAuth').checked,false)
 select('#backMethods').onclick()
 assert.match(gate.innerHTML,/id="googleBtn"/)
 assert.doesNotMatch(gate.innerHTML,/id="entry"/)
 assert.equal(select('#keepAuth').checked,false)
 c.run('signInWithGoogle=async keep=>{window.googleKeep=keep;return {uid:"test"}};openFirebaseWorkspace=async()=>{}')
 await select('#googleBtn').onclick()
 assert.equal(c.run('window.googleKeep'),false)
})
test('Kurulum rehberi kapatılmış olsa da giriş ve kayıt ekranlarından erişilebilir',async t=>{
 const c=await client(t,{uid:null,storage:new Map([['odak-install-dismissed','1']])})
 c.navigator.userAgent='Android'
 await c.authResult(null)
 assert.match(c.run('gate.innerHTML'),/id="authInstallAction"/)
 c.run("authScreen('signup')")
 assert.match(c.run('gate.innerHTML'),/id="authInstallAction"/)
 c.run("authScreen('reset')")
 assert.match(c.run('gate.innerHTML'),/id="authInstallAction"/)
 assert.equal(pwaClient({standalone:true}).run('authInstallButton()'),'')
})
test('Girişten açılan rehber iki cihaz seçeneği sunar ve giriş formunu korur',async()=>{
 const p=pwaClient({ua:'Android',storage:new Map([['odak-install-dismissed','1']])})
 p.gate.innerHTML='<form>Giriş formu</form>'
 p.run('openInstallGuide()')
 assert.equal(p.dialog.open,true)
 assert.match(p.dialog.innerHTML,/Android/)
 assert.match(p.dialog.innerHTML,/iOS/)
 p.nodes.get('dialog #installIos').onclick()
 assert.match(p.dialog.innerHTML,/Paylaş/)
 assert.doesNotMatch(p.dialog.innerHTML,/Chrome/)
 p.nodes.get('dialog #installAndroid').onclick()
 assert.match(p.dialog.innerHTML,/Chrome/)
 assert.doesNotMatch(p.dialog.innerHTML,/Paylaş/)
 let prompted=0
 p.events['window:beforeinstallprompt']({preventDefault(){},async prompt(){prompted++},userChoice:Promise.resolve({outcome:'dismissed'})})
 assert.equal(p.nodes.get('dialog #installAction').hidden,false)
 await p.nodes.get('dialog #installAction').onclick()
 assert.equal(prompted,1)
 assert.equal(p.dialog.open,true)
 assert.equal(p.nodes.get('dialog #installAction').hidden,true)
 assert.match(p.nodes.get('dialog #androidInstallNote').textContent,/Chrome/ )
 assert.doesNotMatch(p.dialog.innerHTML,/Ana ekrana ekle/i)
 p.nodes.get('dialog #closeInstallGuide').onclick()
 assert.equal(p.dialog.open,false)
 assert.equal(p.gate.innerHTML,'<form>Giriş formu</form>')
})
test('Güncelleme açık ders oturumunda bekler ve bitince kendiliğinden etkinleşir',async t=>{
 const p=pwaClient()
 p.run('let db={},studyBusy=true; function active(){return studyBusy}; waitingRelease="use-other-release"; waitingWorker={postMessage:m=>window.__messages.push(m)}; pwaTimerStateChanged()')
 assert.match(p.notice.innerHTML,/otomatik güncellenecek/)
 assert.equal(p.window.__messages.length,0)
 p.run('studyBusy=false; pwaTimerStateChanged()')
 assert.equal(p.window.__messages.length,1)
 assert.equal(p.window.__messages[0].type,'SKIP_WAITING')
 p.run('pwaTimerStateChanged()')
 assert.equal(p.window.__messages.length,1)
})
test('Yeni worker etkinleşse bile açık form veya bekleyen kayıt varken yenilenmez',async t=>{
 const p=pwaClient()
 p.run('dlg.open=true; let dirty=false; reloadReady=true; pwaTimerStateChanged()')
 assert.equal(p.reloads.length,0)
 p.run('dlg.open=false; dirty=true; pwaTimerStateChanged()')
 assert.equal(p.reloads.length,0)
 p.run('dirty=false; pwaTimerStateChanged()')
 assert.equal(p.reloads.length,1)
})
function testWorker(release,messages=[],onActivate=()=>{}){
 return {postMessage(message,ports=[]){
  if(message.type==='GET_RELEASE')ports[0].postMessage({release})
  else{messages.push(message);onActivate()}
 }}
}
test('Sayfa zaten yeni sürümdeyse worker etkinleşir, uygulama açılırken uyarı veya yenileme olmaz',{timeout:2000},async()=>{
 let activated;const activation=new Promise(resolve=>activated=resolve)
 const messages=[],old=testWorker('old'),current=testWorker('odak-shell-current',messages,activated)
 const p=pwaClient({controller:old,waiting:current,secure:true})
 p.run('let db={},authStartupPending=true; function active(){return true}')
 p.events['document:DOMContentLoaded']()
 await activation
 assert.equal(p.notice.hidden,true)
 assert.equal(messages.length,1)
 assert.equal(messages[0].type,'SKIP_WAITING')
 p.serviceWorker.controller=current
 await p.events['worker:controllerchange']()
 assert.equal(p.reloads.length,0)
 assert.equal(p.notice.hidden,true)
 p.run('authStartupPending=false; pwaTimerStateChanged()')
 assert.equal(p.reloads.length,0)
})
test('Gerçek yeni sürüm oturum açılırken sessiz bekler; kronometre yoksa güvenle yenilenir',async()=>{
 const p=pwaClient({controller:testWorker('odak-shell-current'),secure:true})
 p.run('let db={},authStartupPending=true; function active(){return false}')
 p.events['document:DOMContentLoaded']()
 p.serviceWorker.controller=testWorker('different')
 await p.events['worker:controllerchange']()
 assert.equal(p.notice.hidden,true)
 assert.equal(p.reloads.length,0)
 p.run('authStartupPending=false; pwaTimerStateChanged(); pwaTimerStateChanged()')
 assert.equal(p.reloads.length,1)
})
test('Gerçek farklı sürüm etkinleştiğinde çalışan kronometre korunur; bitince tek yenileme',async()=>{
 const p=pwaClient({controller:testWorker('odak-shell-current'),secure:true})
 p.run('let db={},timerBusy=true; function active(){return timerBusy}')
 p.events['document:DOMContentLoaded']()
 p.serviceWorker.controller=testWorker('different')
 await p.events['worker:controllerchange']()
 assert.equal(p.notice.hidden,false)
 assert.match(p.notice.innerHTML,/Çalışman bitince/)
 assert.equal(p.reloads.length,0)
 p.run('timerBusy=false; pwaTimerStateChanged(); pwaTimerStateChanged()')
 assert.equal(p.reloads.length,1)
 assert.equal(p.notice.hidden,true)
})
test('Sürümü bilinmeyen eski worker ve ilk kurulum gereksiz yenileme yapmaz',async()=>{
 const p=pwaClient({controller:testWorker('old'),secure:true})
 p.events['document:DOMContentLoaded']()
 p.serviceWorker.controller=testWorker(undefined)
 await p.events['worker:controllerchange']()
 assert.equal(p.reloads.length,0)
 const first=pwaClient({secure:true})
 first.events['document:DOMContentLoaded']()
 first.serviceWorker.controller=testWorker('different')
 await first.events['worker:controllerchange']()
 assert.equal(first.reloads.length,0)
})
test('Firebase RS256 token doğrulama ve kullanıcı izolasyonu',async t=>{
 const {env,call,tokenA,tokenB}=await fixture(t)

 const health=await (await apiHandler(new Request(host+'/api/health'),env)).json()
 assert.equal(health.ready,true)
 assert.equal(health.firebaseAuth,true)
 assert.equal(health.transfer,false)
 assert.equal('FIREBASE_PROJECT_ID' in health,false)

 assert.equal(health.storage,'packed-v2')
 assert.equal(health.version,JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version);assert.equal(health.encryption,'aes-gcm-v1');assert.equal(health.recovery,false);assert.equal(health.rateLimit,false);assert.equal(health.accountDelete,'server-v1')
 assert.equal((await call({action:'key'},{},tokenA)).status,410)
 const ct=packRaw('{"name":"Öğrenci"}')
 assert.equal((await call({action:'save',revision:0,content:ct},{},tokenA)).status,200)
 assert.equal((await call({action:'read'},{},tokenA)).status,200)
 assert.equal((await call({action:'read'},{},tokenB)).status,404)
 assert.equal((await call({action:'remove',revision:0},{},tokenB)).status,200)
 assert.equal((await call({action:'read'},{},tokenA)).status,200)
 assert.equal((await call({action:'remove',revision:1},{},tokenA)).status,200)
 assert.equal((await call({action:'read'},{},tokenA)).status,404)
})
test('Firebase token hata senaryoları: doğrulanmamış e-posta, süre dolumu, yanlış aud/iss, bozuk imza, eksik env',async t=>{
 const {env,jwks,sign}=await fixture(t)
 const bearerCall=(token,payload,customEnv=env)=>apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),customEnv,{jwks})

 const unverified=await sign(baseClaims('uid-unv',{email_verified:false}))
 const unvRes=await bearerCall(unverified,{action:'read'})
 assert.equal(unvRes.status,403)
 assert.equal((await unvRes.json()).error,'email_not_verified')

 const expired=await sign(baseClaims('uid-exp',{exp:Math.floor(Date.now()/1000)-300}))
 assert.equal((await bearerCall(expired,{action:'read'})).status,401)

 const wrongAud=await sign(baseClaims('uid-aud',{aud:'other-project'}))
 assert.equal((await bearerCall(wrongAud,{action:'read'})).status,401)

 const wrongIss=await sign(baseClaims('uid-iss',{iss:'https://securetoken.google.com/other-project'}))
 assert.equal((await bearerCall(wrongIss,{action:'read'})).status,401)

 const valid=await sign(baseClaims('uid-tamper'))
 const tampered=valid.slice(0,-3)+'AAA'
 assert.equal((await bearerCall(tampered,{action:'read'})).status,401)

 const noProject=await bearerCall(valid,{action:'read'},{DB:env.DB})
 assert.equal(noProject.status,503)
 assert.equal((await noProject.json()).error,'firebase_not_configured')

 const noSecret=await bearerCall(valid,{action:'key'},{DB:env.DB,FIREBASE_PROJECT_ID:env.FIREBASE_PROJECT_ID})
 assert.equal(noSecret.status,503)
 assert.equal((await noSecret.json()).error,'storage_unavailable')
})
test('Firebase istemci yapılandırması ve Türkçe hata eşlemeleri',async t=>{
 const c=await client(t)
 assert.equal(typeof c.run('isFirebaseConfigured()'),'boolean')
 c.run("location.href='https://odak-yks.pages.dev/'")
 c.navigator.userAgent='iPhone'
 c.navigator.standalone=true
 assert.equal(c.run('iosGoogleRedirect()'),true)
 c.run(`let savedChoice,redirectCount=0
  const googleMock={GoogleAuthProvider:class{setCustomParameters(){}},signInWithRedirect:async()=>{redirectCount++},getRedirectResult:async()=>({user:{uid:'example'}})}
  applyAuthPersistence=async()=>({auth:{},mod:googleMock})
  rememberOfflineChoice=async(user,keep)=>{savedChoice=keep}`)
 await c.run('signInWithGoogle(false)')
 assert.equal(c.run('redirectCount'),1)
 await c.run('finishGoogleReturn({},googleMock)')
 assert.equal(c.run('savedChoice'),false)
 assert.equal(c.run('sessionStorage.getItem(googlePendingKey)'),null)
 c.run('sessionStorage.setItem=()=>{throw new Error()}')
 await assert.rejects(c.run('signInWithGoogle(true)'),/geçici oturum/)
 assert.equal(c.run('redirectCount'),1)
 c.navigator.standalone=false
 c.run('globalThis.matchMedia=()=>({matches:false})')
 assert.equal(c.run('iosGoogleRedirect()'),false)
 c.navigator.standalone=true
 c.navigator.userAgent='Android'
 assert.equal(c.run('iosGoogleRedirect()'),false)
 // Sign-in and new-tab startup must prefer the same persistent storage.
 // Otherwise Firebase migrates the session and the original tab sees logout.
 c.run('const persistenceMock={browserLocalPersistence:{type:"local"},indexedDBLocalPersistence:{type:"indexed"},browserSessionPersistence:{type:"session"},browserPopupRedirectResolver:{}}')
 assert.equal(c.run('firebaseAuthOptions(persistenceMock).persistence[0]===firebaseLoginPersistence(persistenceMock,true)'),true)
 assert.deepEqual(Array.from(c.run('firebaseAuthOptions(persistenceMock).persistence.map(p=>p.type)')),['local','indexed','session'])
 assert.equal(c.run('firebaseLoginPersistence(persistenceMock,false).type'),'session')
 assert.equal(c.run('firebaseAuthOptions(persistenceMock).popupRedirectResolver===persistenceMock.browserPopupRedirectResolver'),true)
 assert.equal(c.run('authErrorMessage({code:"auth/wrong-password"})'),'E-posta veya şifre hatalı.')
 assert.equal(c.run('authErrorMessage({code:"auth/email-already-in-use"})'),'Bu e-posta adresi zaten kayıtlı. Giriş yapmayı dene.')
 assert.equal(c.run('authErrorMessage({code:"auth/weak-password"})'),'Şifren en az 6 karakter olmalı.')
 assert.equal(c.run('authErrorMessage({code:"auth/requires-recent-login"})'),'Güvenlik için hesabını silmeden önce çıkış yapıp yeniden giriş yapman gerekiyor.')
})

test('Konu kataloğu kitap odaklı ayrıntıları içerir ve ders kimlikleri değişmez',async t=>{
 const c=await client(t)
 assert.equal(c.run('subjects[0]'),'TYT Matematik')
 assert.equal(c.run('subjects[2]'),'TYT/AYT Geometri')
 assert.equal(c.run('subjects[27]'),'TYT/AYT Geometri')
 for(const [s,names] of [[0,['Tek ve Çift Sayılar','Ardışık Sayılar','Faktöriyel','Kesir Problemleri']],[1,['Zamirler','Zarflar','Ek Fiil']],[2,['Yamuk','Dik Üçgen','Paralelkenar','Kare']],[3,['Permütasyon','Kombinasyon','Limit','Süreklilik']],[29,['Hidrokarbonlar','Alkoller ve Eterler']]]){
  const list=c.run('topicList('+s+')')
  for(const name of names)assert.ok(list.includes(name),name)
  assert.equal(new Set(list).size,list.length)
 }
 assert.equal(c.run('topicMatches("Birinci Dereceden Eşitsizlikler","basit esitsizlik")'),true)
})
test('Tek konu alanı kaynaktaki konuları ve katalog eşleşmelerini birlikte bulur',async t=>{
 const c=await client(t)
 const rows=c.run(`(()=>{
  db=seed();db.track='EA';db.books=[{id:'aaa',s:0,name:'Test kitabı',outline:[{id:'line',name:'Üslü Sayılar',chapter:'Sayılar'},{id:'flat',name:'Genel',flat:true}]},{id:'bbb',s:1,name:'Türkçe',outline:[{id:'other',name:'Üslü Sayılar'}]}]
  return reviewSuggestions(0,'','uslu sayi')
 })()`)
 assert.equal(rows.length,2)
 assert.equal(rows[0].bookId,'aaa');assert.equal(rows[0].lineId,'line')
 assert.equal(rows[1].name,'Üslü Sayılar');assert.equal(rows[1].bookId,undefined)
 assert.equal(c.run('reviewSuggestions(0,"aaa","Genel").length'),0)
 assert.ok(c.run('reviewSuggestions(0,"","esitsizlik").some(x=>x.name==="Birinci Dereceden Eşitsizlikler")'))
})
test('Eski dört tekrar yıl geçişinde korunur, yeni tarihler bağımsız ve sıralı',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  db=seed()
  const old={id:id(),s:0,name:'Eski konu',d:'2026-12-28',checks:[true,false,true,false]}
  const custom={id:id(),s:0,name:'Yeni konu',d:'2026-12-28',...reviewRecord(new Map([['2027-03-02',false],['2026-12-30',true],['2027-01-17',false]]))}
  db.topics.push(old,custom)
  return {legacy:reviewDates(old),custom:reviewDates(custom),checks:custom.checks,valid:valid(db),rows:reviews().map(x=>[x.d,x.done]),html:review(reviews().find(t=>t.name==='Yeni konu'))}
 })()`)
 assert.equal(result.legacy.join(','),'2026-12-29,2027-01-04,2027-01-11,2027-01-25')
 assert.equal(result.custom.join(','),'2026-12-30,2027-01-17,2027-03-02')
 assert.equal(result.checks.join(','),'true,false,false');assert.equal(result.valid,true)
 assert.equal(result.rows.length,7)
 assert.match(result.html,/mark:[a-f0-9-]+:2026-12-30/)
 assert.doesNotMatch(result.html,/\. gün/)
 assert.equal(c.run('db.topics[1].reviewDates.reverse();valid(db)'),false)
})
test('Takvim geçmişi, tamamlanan günleri, çoklu seçimi ve ay geçişini doğru gösterir',async t=>{
 const c=await client(t)
 const html=c.run(`reviewCalendarHTML('2027-01-01',new Map([['2027-01-03',true],['2027-01-08',false],['2027-01-11',false]]),new Map([['2027-01-03',true]]),'2027-01-05')`)
 assert.equal((html.match(/data-review-date=/g)||[]).length,31)
 assert.match(html,/data-review-date="2027-01-03" aria-pressed="true"[^>]+disabled/)
 assert.match(html,/data-review-date="2027-01-04" aria-pressed="false"[^>]+disabled/)
 assert.match(html,/data-review-date="2027-01-08" aria-pressed="true"[^>]+>/)
 assert.doesNotMatch(html,/data-review-date="2027-01-08"[^>]+disabled/)
 assert.match(html,/Ocak 2027/)
 assert.equal(c.run('periodStart(1,"2026-12-01",1)'),'2027-01-01')
})
test('Eşzamanlı tarih ekleme ve tamamlama farklı günlere kaymaz; silinen tarih dönmez',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b={id:'topic',s:0,name:'Konu',d:'2026-12-20',checks:[false,false,false,false]}
  const l={...b,...reviewRecord(new Map([['2026-12-22',false],['2026-12-27',false],['2027-01-03',false],['2027-01-17',false]]))}
  const r={...b,checks:[true,true,false,true]}
  return mergeTopic(b,l,r)
 })()`)
 assert.equal(result.reviewDates.join(','),'2026-12-22,2026-12-27,2027-01-03,2027-01-17')
 assert.equal(result.checks.join(','),'false,true,false,true')
})
test('Aynı göreve iki cihazdan eklenen özel tekrarlar gün bazında tekilleşir',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b=seed();b.tasks=[{id:'task',done:true}]
  const l=cloneState(b),r=cloneState(b)
  l.topics.push({id:'left',link:'task',d:'2026-12-20',...reviewRecord(new Map([['2027-01-01',true],['2027-01-05',false]]))})
  r.topics.push({id:'right',link:'task',d:'2026-12-20',...reviewRecord(new Map([['2027-01-01',false],['2027-01-02',false]]))})
  return mergeSnapshots(b,l,r)
 })()`)
 assert.equal(result.topics.length,1)
 assert.equal(result.topics[0].reviewDates.join(','),'2027-01-01,2027-01-02,2027-01-05')
 assert.equal(result.topics[0].checks.join(','),'true,false,false')
})
test('Eşzamanlı birbirini tamamlayan silmeler geçersiz boş tekrar oluşturmaz',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b={name:'Konu',d:'2026-12-20',reviewDates:['2027-01-01','2027-01-02'],checks:[false,false]}
  return mergeTopic(b,{...b,reviewDates:['2027-01-01'],checks:[false]},{...b,reviewDates:['2027-01-02'],checks:[true]})
 })()`)
 assert.equal(result.reviewDates.join(','),'2027-01-02')
 assert.equal(result.checks.join(','),'true')
})
test('Görev bitirme tekrar günlerini dayatmaz ve görev tamamlanmasını korur',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  db=seed();db.tasks=[{id:'task',s:0,name:'Konu',d:now(),review:true,done:false}]
  save=()=>{};render=()=>{};planReview=(o,put)=>{globalThis.reviewInput=o;globalThis.reviewPut=put}
  act('toggle','task')
  const before={done:db.tasks[0].done,topics:db.topics.length,name:reviewInput.name}
  reviewPut({s:0,name:reviewInput.name,d:now(),...reviewRecord(new Map([[add(now(),3),false]]))})
  return {before,topic:db.topics[0]}
 })()`)
 assert.equal(result.before.done,true);assert.equal(result.before.topics,0);assert.equal(result.before.name,'Konu')
 assert.equal(result.topic.link,'task');assert.equal(result.topic.reviewDates.length,1)
})

test('Kaynak toplu konu seçimi önceden eklenmişleri gizler ve Türkçe aramayı destekler',async t=>{
 const c=await client(t)
 const result=c.run('availableResourceTopics(0,["  ÜSLÜ SAYILAR ","Köklu Sayılar"],"sayilar")')
 assert.ok(result.includes('Tek ve Çift Sayılar'))
 assert.ok(result.includes('Ardışık Sayılar'))
 assert.ok(!result.includes('Üslü Sayılar'))
 assert.ok(!result.includes('Köklü Sayılar'))
 assert.equal(new Set(result).size,result.length)
})

test('PWA üst ve alt menüleri güvenli ekran alanlarını korur',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const css=readFileSync(new URL('./study.css',import.meta.url),'utf8')
 assert.match(html,/viewport-fit=cover/)
 // WebKit 313800: black-translucent can reserve an unreachable strip below the installed app.
 assert.match(html,/<meta name="apple-mobile-web-app-status-bar-style" content="black">/)
 assert.doesNotMatch(html,/apple-mobile-web-app-status-bar-style[^>]*black-translucent/)
 assert.match(html,/<div id="inside" hidden><header>/)
 assert.match(css,/#inside>header\s*\{[^}]*padding-top:env\(safe-area-inset-top,0px\)/)
 assert.match(css,/#primary-nav\s*\{[^}]*env\(safe-area-inset-bottom\)/)
 assert.match(html,/<\/header>.*<main class="wrap"><\/main><nav id="primary-nav"/)
 assert.match(css,/#inside:not\(\[hidden\]\)\{[^}]*height:100dvh/)
 assert.match(css,/#inside>main\.wrap\{[^}]*min-height:0[^}]*overflow-y:auto/)
 assert.match(css,/#inside>#primary-nav\{[^}]*position:relative;inset:auto;flex:none/)
 assert.match(readFileSync(new URL('./app.js',import.meta.url),'utf8'),/hashchange[^\n]*main\.scrollTop=0/)

})
test('Bitir süreyi duraklatır, yalnız ders seçimi oturumu kaydeder',async t=>{
 const c=await client(t)
 c.run('db=seed(); db.timer={s:0,start:Date.now()-120000,parts:[]}; render=()=>{}; save=()=>{}')
 const html=c.run('home()')
 assert.match(html,/Çalışma sürüyor/)
 assert.doesNotMatch(html,/timerSubject|goal-bar|id="coach"/)
 c.run('finishTimer()')
 assert.equal(c.run('db.sessions.length'),0)
 assert.equal(c.run('db.timer.start'),0)
 assert.match(c.run('dlg.innerHTML'),/Ders seç/)
 assert.doesNotMatch(c.run('dlg.innerHTML'),/Kaynak|Tekrar/)
 c.run('const finishedRun=timerIdentity(db.timer)')
 assert.equal(c.run('recordTimer(finishedRun,1)'),true)
 assert.equal(c.run('recordTimer(finishedRun,1)'),false)
 assert.equal(c.run('db.sessions.length'),1)
 assert.equal(c.run('db.sessions[0].s'),1)
 assert.ok(c.run('db.sessions[0].ms')>=120000)
})
test('Oturum seçicisi bugünkü planı ve son dersleri öne çıkarır, alan dışı dersleri gizler',async t=>{
 const c=await client(t)
 const html=c.run(`db=seed();db.track='EA'
 db.tasks=[{d:now(),s:4},{d:now(),s:4},{d:now(),s:20,done:true},{d:add(now(),1),s:23}]
 db.sessions=[{s:28},{s:3},{s:1}]
 finishCourses()`)
 const [quick,rest]=html.split('<details>')
 assert.deepEqual([...quick.matchAll(/data-course="(\d+)"/g)].map(m=>+m[1]),[4,3,1])
 assert.match(rest,/Diğer dersler/)
 assert.match(rest,/Genel çalışma/)
 assert.doesNotMatch(html,/AYT Fizik/)
 assert.equal((html.match(/data-course="4"/g)||[]).length,1)
 for(const track of ['SAY','SÖZ','EA','TYT','DİL','']){
  const rendered=c.run('db.track='+JSON.stringify(track)+';finishCourses()')
  const ids=[...rendered.matchAll(/data-course="(\d+)"/g)].map(m=>+m[1])
  assert.equal(new Set(ids).size,ids.length)
  assert.equal(ids.length,c.run('groups().flatMap(g=>g[1]).length+1'))
 }
})

test('Ders dağılımı gün, hafta ve ay görünümünde oturumların üstündedir',async t=>{
 const c=await client(t)
 c.run("db=seed();db.sessions=[{s:0,d:now(),ms:60000}]")
 for(const period of [0,1])for(const chosen of [true,false]){
  const html=c.run('period='+period+';selectedDay='+(chosen?'now()':"''")+';stats()')
  const chart=html.indexOf(chosen?'Günün ders dağılımı':'Ders dağılımı')
  assert.ok(chart!==-1&&chart<html.indexOf(chosen?'Çalışma saatleri</h2>':'Oturumlar</h2>'))
  assert.match(html,/stack mt stats-panels/)
 }
})

test('Testli görevin açıklaması formda, listede, ayrıntıda ve yinelemede korunur',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='EA'
 const lineId=id(),bookId=id(),note='Yanlışları <incele>'
 db.books=[{id:bookId,s:0,name:'Kitap',unit:'test',n:0,total:3,outline:[{id:lineId,name:'Konu',chapter:'',n:0,total:3}]}]
 const entry={id:id(),name:'Kitap',s:0,src:'Kitap',min:0,d:now(),bookId,done:false,picks:[{lineId,marks:[1,2]}]}
 db.tasks=[entry]
 let submitTask
 modal=(title,html,submit)=>{submitTask=submit}
 bindTaskDuration=()=>{};sourceWire=()=>{}
 const fieldStub={value:bookId,options:[{}],addEventListener(){}}
 const formStub=dlg.querySelector('form')
 formStub.elements={bookId:fieldStub,s:{...fieldStub,value:'0'},description:{disabled:false}}
 formStub.classList.add=()=>{}
 editTask(entry,data=>Object.assign(entry,data),'task:'+entry.id)
 submitTask({s:'0',d:now(),bookId,description:note,repeat:'day'})
 openTask(entry.id)`)
 assert.equal(c.run('formStub.elements.description.disabled'),false)
 assert.equal(c.run('taskDescription(entry)'), 'Yanlışları <incele>')
 for(const view of ['home()','planner()','dlg.innerHTML'])assert.match(c.run(view),/Yanlışları &lt;incele&gt;/)
 assert.equal(c.run('entry.repeat'),'')
 assert.equal(c.run('taskDescription(routineDay({...entry,routine:true,repeat:"day"},add(now(),1)))'),'Yanlışları <incele>')
 assert.equal(c.run('valid(db)'),true)
 c.run("submitTask({s:'0',d:now(),bookId,description:''})")
 assert.equal(c.run('taskDescription(entry)'),'')
 assert.doesNotMatch(c.run('task(entry)'),/Yanlışları/)
 c.run("submitTask({s:'0',d:now(),bookId,description:'Kitap'})")
 assert.equal(c.run('taskDescription(entry)'),'Kitap')
})

test('Bir cihazda açıklama düzenlenirken diğerinde test işaretlenebilir',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const oldTask={id:id(),name:'Kitap',src:'Kitap',bookId:'b',s:0,d:now(),min:0,done:false,picks:[{lineId:'l',marks:[1,2]}]}
 const changed={...oldTask,name:'Önce çöz',description:'Önce çöz'},progress=cloneState(oldTask)
 setTaskTest(progress,0,1)
 const combined=mergeTask(oldTask,changed,progress)`)
 assert.equal(c.run('taskDescription(combined)'),'Önce çöz')
 assert.equal(c.run('taskProgress(combined).count'),1)
})

test('Kaynaklı görev ders adıyla görünür, yineleme sonraki günü açar',async t=>{
 const c=await client(t)
 c.run(`db=seed(); db.tasks=[{id:'11111111-1111-4111-8111-111111111111',name:'345',s:0,d:now(),min:0,done:false,bookId:'book',src:'345',repeat:'day',picks:[{lineId:'line',marks:[1,2]}]}]`)
 const html=c.run('task(db.tasks[0])')
 assert.match(html,/TYT Matematik/)
 assert.match(html,/345/)
 assert.match(c.run('taskTime(125)'),/2 saat 5 dk/)
 assert.doesNotMatch(html,/125 dk/)
 c.run('db.tasks[0].done=true; spawnRepeat(db.tasks[0])')
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('db.tasks[1].d'),c.run('add(now(),1)'))
 assert.equal(c.run('db.tasks[1].done'),false)
 c.run('db.tasks[0].done=false; dropRepeat(db.tasks[0])')
 assert.equal(c.run('db.tasks.length'),1)
})

test('Eski görev başlığı, tarih ve süre korunur, kaynak olmadan da okunur',async t=>{
 const c=await client(t)
 c.run(`db=seed(); db.tasks=[{id:id(),name:'Paragraf <ödev>',s:0,d:'2027-05-12',min:125,src:'',review:true,done:false}]`)
 const html=c.run('task(db.tasks[0])')
 assert.match(html,/Paragraf &lt;ödev&gt;/)
 assert.match(html,/2 saat 5 dk/)
 assert.ok(html.includes(c.run('fmt(db.tasks[0].d)')))
 assert.equal(c.run('taskTime(0)'),'')
 assert.equal(c.run('taskTime(45)'),'45 dk')
 assert.equal(c.run('taskTime(120)'),'2 saat')
 assert.equal(c.run('valid(db)'),true)
})

test('Görevi planlamak kaynağı işaretlemez, kaynak silinse bile bölüm ve testler okunur',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const bookForTask={name:'Orijinal',id:id(),unit:'test',s:0,outline:[{id:'a',chapter:'Sayılar',name:'Temel',total:12,n:1,marks:[4]},{id:'b',name:'Kümeler',total:6,n:0}]}
 db.books.push(bookForTask)
 const prior=cloneState(bookForTask)
 const taskPicks=taskSelection(bookForTask,new Map([['a',new Set([7,2,1])],['b',new Set([3])]]),{})
 db.tasks=[{id:id(),s:0,src:bookForTask.name,bookId:bookForTask.id,name:'Not al',min:0,d:now(),done:false,picks:taskPicks}]`)
 const detail=c.run('taskDetail(db.tasks[0])')
 assert.equal(detail,'Orijinal · Sayılar › Temel · Test 1–2, 7 · Kümeler · Test 3 · Not al')
 assert.equal(c.run('sameState(prior,bookForTask)'),true)
 c.run('db.books=[]')
 assert.equal(c.run('taskDetail(db.tasks[0])'),detail)
 assert.equal(c.run('valid(db)'),true)
})

test('Görev baloncuğu iki ekranda aynı içeriği gösterir',async t=>{
 const c=await client(t)
 c.run(`db=seed();page='planlayici';db.tasks=[{id:id(),name:'Orijinal',s:0,d:now(),min:75,src:'Orijinal',repeat:'week',done:false,picks:[{lineId:'l',marks:[1,2,4,12],label:'Temel'}]}]`)
 const html=c.run('task(db.tasks[0])')
 assert.match(html,/task-pill/)
 assert.match(html,/Temel · Test 1–2, 4, 12/)
 assert.match(html,/1 saat 15 dk/)
 assert.match(html,/Her hafta/)
 assert.equal(c.run("page='bugun';task(db.tasks[0])").match(/<span class="grow">.*<\/span>/)[0],html.match(/<span class="grow">.*<\/span>/)[0])
 assert.match(c.run('moveTask(db.tasks[0].id);dlg.innerHTML'),/move-task-date/)
})
test('Ayrıntıdaki Tamamla kalan testleri ve kaynağı tek işlemde tamamlar',async t=>{
 const c=await client(t)
 c.run(`db=seed();const b=id(),l=id(),taskKey=id()
 db.books=[{id:b,s:0,name:'Kitap',unit:'test',n:1,total:6,outline:[{id:l,name:'Temel',chapter:'',n:1,total:6,marks:[1]}]}]
 db.tasks=[{id:taskKey,s:0,src:'Kitap',name:'Kitap',bookId:b,d:now(),min:0,done:false,repeat:'day',picks:[{lineId:l,marks:[1,2,4]}]}]
 setTaskTest(db.tasks[0],0,2);openTask(taskKey)`)
 assert.match(c.run('dlg.innerHTML'),/data-act="close" class="soft task-close" >Tamam/)
 assert.match(c.run('dlg.innerHTML'),/data-act="task-toggle:[^"]+" class="primary task-complete"/)
 assert.equal(c.run('completeTaskTests(db.tasks[0])'),true)
 assert.equal(c.run('db.tasks[0].done'),true)
 assert.equal(c.run('db.books[0].outline[0].marks.join()'),'1,2,4')
 assert.equal(c.run('db.books[0].outline[0].taskMarks.join()'),'2,4')
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('taskProgress(db.tasks[1]).count'),0)
 assert.equal(c.run('completeTaskTests(db.tasks[0])'),false)
 c.run('openTask(taskKey)')
 assert.match(c.run('dlg.innerHTML'),/task-close" >Tamam/)
 c.run('setTaskTest(db.tasks[0],0,1)')
 assert.equal(c.run('db.tasks[0].done'),false)
 assert.equal(c.run('db.books[0].outline[0].marks.join()'),'1,2,4')
 assert.equal(c.run('db.tasks.length'),1)
 assert.equal(c.run('valid(db)'),true)
})

test('Rutinler tamamlanmadan gelecekteki günlerde görünür, görev sayısını etkilemez',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='EA';page='planlayici';planDate=now()
 const r={id:id(),routine:true,repeat:'day',name:'',description:'',src:'',s:0,min:0,d:now(),done:false}
 const weekly={...r,id:id(),repeat:'week',s:1}
 db.tasks=[r,weekly]`)
 assert.equal(c.run('routineDays(now()).length'),2)
 assert.equal(c.run('routineDays(add(now(),1)).length'),1)
 assert.equal(c.run('routineDays(add(now(),7)).length'),2)
 assert.equal(c.run('db.tasks.length'),2)
 const html=c.run('planner()')
 assert.match(html,/Rutinler/)
 assert.doesNotMatch(html,/class="planner-count/)
 assert.ok(html.indexOf('Rutinler')<html.indexOf('Bu gün için görev yok.'))
 assert.ok(html.indexOf('Bu gün için görev yok.')<html.indexOf('Tekrarlar'))
 assert.doesNotMatch(c.run('home()'),/plan-routine/)
 assert.match(c.run('home()'),/TYT Matematik/)
 c.run(`const keyForDay=routineDays(now())[0].id
 openTask(keyForDay)`)
 assert.equal(c.run('db.tasks.length'),2)
 c.run('render=()=>{};save=()=>{};toggleTaskCompletion(keyForDay)')
 assert.equal(c.run('routineDays(now())[0].done'),true)
 assert.equal(c.run('routineDays(add(now(),1))[0].done'),false)
 assert.equal(c.run('db.tasks.length'),3)
 c.run('toggleTaskCompletion(keyForDay)')
 assert.equal(c.run('routineDays(now())[0].done'),false)
 assert.equal(c.run('valid(db)'),true)
})

test('Eski yinelenen görevler tek rutine dönüşür ve her günün eski kaydı korunur',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const old={id:id(),repeat:'month',name:'Soru çöz',src:'',s:0,min:0,d:'2027-01-31',done:true}
 db.tasks=[old];spawnRepeat(old)
 const beforeIds=db.tasks.map(t=>t.id)`)
 await c.run('upgrade(db)')
 assert.equal(c.run('db.tasks.filter(t=>t.routine).length'),1)
 assert.equal(c.run('db.tasks.filter(t=>t.routineId).length'),2)
 assert.equal(c.run('beforeIds.every(key=>db.tasks.some(t=>t.id===key))'),true)
 assert.equal(c.run('routineDays("2027-01-31")[0].done'),true)
 assert.equal(c.run('routineDays("2027-03-31").length'),1)
 assert.equal(c.run('routineDays("2027-03-28").length'),0)
 await c.run('upgrade(db)')
 assert.equal(c.run('db.tasks.length'),3)
 assert.equal(c.run('valid(db)'),true)
})

test('İki cihaz aynı rutin gününü ilk kez işaretlerken testler ve kaynak birleşir',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const bookId=id(),lineId=id()
 db.books=[{id:bookId,name:'Kitap',unit:'test',s:0,n:0,total:4,outline:[{id:lineId,name:'Konu',chapter:'',n:0,total:4}]}]
 db.tasks=[{id:id(),routine:true,repeat:'day',name:'Kitap',src:'Kitap',s:0,min:0,d:now(),done:false,bookId,picks:[{lineId,marks:[1,3]}]}]
 const before=cloneState(db),left=cloneState(db),right=cloneState(db)
 db=left;const first=taskById(routineDays(now())[0].id,true);setTaskTest(first,0,1)
 db=right;const second=taskById(routineDays(now())[0].id,true);setTaskTest(second,0,3)
 db=mergeSnapshots(before,left,right)`)
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('routineDays(now())[0].done'),true)
 assert.equal(c.run('db.books[0].outline[0].marks.join()'),'1,3')
 assert.equal(c.run('routineDays(add(now(),1))[0].done'),false)
 assert.equal(c.run('valid(db)'),true)
 c.run('save=()=>{};render=()=>{};toggleTaskCompletion(routineDays(now())[0].id)')
 assert.equal(c.run('db.books[0].n'),0)
 assert.equal(c.run('routineDays(now())[0].done'),false)
})

test('Planlayıcı yalnız açık görevleri geçerli başka bir güne taşır',async t=>{
 const c=await client(t)
 c.run(`db=seed(); page='planlayici'
 const entry={id:id(),name:'Türev',s:0,src:'',d:'2027-02-14',min:0,done:false,repeat:'month',monthDay:14}
 db.tasks=[entry]`)
 assert.equal(c.run("moveTaskTo(entry.id,'2027-02-29',false)"),false)
 assert.equal(c.run("moveTaskTo(entry.id,'2027-02-14',false)"),false)
 assert.match(c.run("task(entry)"),/task-edit/)
 assert.match(c.run("task(entry)"),/data-act="open-task:/)
 assert.doesNotMatch(c.run("task(entry)"),/task-grip/)
 assert.match(c.run('planner()'),/planner-trash/)
 assert.equal(c.run("moveTaskTo(entry.id,'2027-03-21',false)"),true)
 assert.equal(c.run('planDate'),'2027-03-21')
 c.run('entry.done=true;spawnRepeat(entry)')
 assert.equal(c.run('db.tasks[1].d'),'2027-04-21')
 assert.doesNotMatch(c.run('task(entry)'),/task-edit|task-grip|draggable="true"/)
 assert.equal(c.run("moveTaskTo(entry.id,'2027-03-17',false)"),false)
 assert.equal(c.run('entry.d'),'2027-03-21')
})

test('Planlayıcı çöp hedefi yalnız açık normal görevi siler',async t=>{
 const c=await client(t)
 c.run(`db=seed();page='planlayici';save=()=>{};render=()=>{}
 const open={id:id(),name:'Limit',s:0,src:'',d:now(),min:0,done:false}
 const done={id:id(),name:'Türev',s:0,src:'',d:now(),min:0,done:true}
 const routine={id:id(),routine:true,repeat:'day',name:'',description:'',src:'',s:0,min:0,d:now(),done:false}
 db.tasks=[open,done,routine]`)
 assert.equal(c.run('removePlannerTask(done.id)'),false)
 assert.equal(c.run('removePlannerTask(routine.id)'),false)
 assert.equal(c.run('db.tasks.length'),3)
 assert.equal(c.run('removePlannerTask(open.id)'),true)
 assert.equal(c.run('db.tasks.map(t=>t.id).join()'),c.run('[done.id,routine.id].join()'))
 assert.equal(c.run('valid(db)'),true)
})

test('Aylık görev kısa aydan sonra ilk gün numarasına döner ve taşınan kopya korunur',async t=>{
 const c=await client(t)
 c.run(`db=seed(); db.tasks=[{id:id(),s:0,name:'Deneme',src:'',d:'2027-01-31',min:0,done:true,repeat:'month'}]
 spawnRepeat(db.tasks[0]);db.tasks[1].done=true;spawnRepeat(db.tasks[1])`)
 assert.equal(c.run('db.tasks[1].d'),'2027-02-28')
 assert.equal(c.run('db.tasks[2].d'),'2027-03-31')
 assert.equal(c.run("nextRepeatDate('2028-01-31','month')"),'2028-02-29')
 assert.equal(c.run("nextRepeatDate('2028-01-31','biweek')"),'2028-02-14')
 c.run(`moveTaskTo(db.tasks[2].id,'2027-03-25',false)
 db.tasks[1].done=false;dropRepeat(db.tasks[1]);db.tasks[1].done=true;spawnRepeat(db.tasks[1])`)
 assert.equal(c.run('db.tasks.length'),3)
 assert.equal(c.run('db.tasks[2].d'),'2027-03-25')
})

test('İki cihazda bağımsız görev alanları ve aynı bölümdeki test ekleme ve çıkarmaları birleşir',async t=>{
 const c=await client(t)
 c.run(`const initial=seed()
 initial.tasks=[{id:id(),s:0,src:'345',bookId:'book',name:'345',d:'2027-05-10',min:0,done:false,picks:[{lineId:'l',marks:[1,2]}]}]
 const localTasks=cloneState(initial),cloudTasks=cloneState(initial)
 Object.assign(localTasks.tasks[0],{min:125,picks:[{lineId:'l',label:'Kümeler',unit:'test',marks:[2,4]}]})
 Object.assign(cloudTasks.tasks[0],{d:'2027-05-12',repeat:'week',picks:[{lineId:'l',label:'Kümeler',marks:[1,2,3]}]})
 const result=mergeSnapshots(initial,localTasks,cloudTasks)`)
 assert.equal(c.run('result.tasks[0].picks[0].marks.join()'),'2,3,4')
 assert.equal(c.run('result.tasks[0].lineLabel'),'Kümeler')
 assert.equal(c.run('result.tasks[0].min'),125)
 assert.equal(c.run('result.tasks[0].repeat'),'week')
 assert.equal(c.run('result.tasks[0].d'),'2027-05-12')
 assert.equal(c.run('valid(result)'),true)
 c.run(`Object.assign(cloudTasks.tasks[0],{bookId:'new',src:'Orijinal',name:'Orijinal',picks:[]})`)
 assert.equal(c.run('mergeSnapshots(initial,localTasks,cloudTasks).tasks[0].picks.length'),0)
})

test('İki çevrimdışı cihaz aynı görevi tamamlayınca yalnız bir sonraki görev kalır',async t=>{
 const c=await client(t)
 c.run(`const initial=seed()
 initial.tasks=[{id:id(),name:'Paragraf',s:1,d:'2027-03-19',src:'',min:0,done:false,repeat:'week'}]
 const localTasks=cloneState(initial),cloudTasks=cloneState(initial)
 localTasks.tasks[0].min=45
 for(const device of [localTasks,cloudTasks]){db=device;db.tasks[0].done=true;spawnRepeat(db.tasks[0])}
 db=mergeSnapshots(initial,localTasks,cloudTasks)`)
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('db.tasks[0].nextId'),c.run('db.tasks[1].id'))
 assert.equal(c.run('db.tasks[1].d'),'2027-03-26')
 assert.equal(c.run('db.tasks[1].min'),45)
 c.run('db.tasks[0].done=false;dropRepeat(db.tasks[0])')
 assert.equal(c.run('db.tasks.length'),1)
 c.run(`db=localTasks;moveTaskTo(localTasks.tasks[1].id,'2027-03-29',false);db=mergeSnapshots(initial,localTasks,cloudTasks)`)
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('db.tasks[1].d'),'2027-03-29')
 assert.equal(c.run('db.tasks[0].nextId'),c.run('db.tasks[1].id'))
})

test('Bugünün planı görevlerle yalnız bugünkü tekrarları birlikte sayar',async t=>{
 const c=await client(t)
 const html=c.run(`db=seed();db.track='EA';page='bugun'
 db.tasks=[{id:id(),s:0,name:'Denklem çöz',src:'',min:45,d:now(),done:false}]
 db.topics=[{id:id(),s:1,name:'Paragraf',reviewDates:[add(now(),-1),now(),add(now(),1)],checks:[false,true,false]},
 {id:id(),s:0,name:'Yarın çalış',reviewDates:[add(now(),1)],checks:[false]}]
 home()`)
 assert.match(html,/Bugünün planı/)
 assert.match(html,/1 \/ 2/)
 assert.match(html,/TYT Matematik<\/b><span class="task-part"> · Denklem çöz/)
 assert.equal((html.match(/ · Paragraf<\/span>/g)||[]).length,1)
 assert.match(html,/data-act="streak"/)
 assert.doesNotMatch(html,/id="weekly"|Sıradaki tekrar|Bekleyen tekrarlar|Yarın çalış/)
})

test('Görev testleri kaynakta tek tek ilerler ve yineleme boş başlar',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const testTask={id:id(),name:'Soru',s:0,d:now(),min:0,done:false,bookId:'b',src:'Kitap',repeat:'day',picks:[{lineId:'l',marks:[2,7]},{lineId:'k',marks:[1]}]}
 db.tasks=[testTask];db.books=[{id:'b',name:'Kitap',unit:'test',outline:[{id:'l',marks:[4],total:8,n:1},{id:'k',total:1,n:0}]}]
 recalc(db.books[0])`)
 assert.match(c.run('task(testTask)'),/Test 2, 7 · Test 1/)
 assert.equal(c.run('setTaskTest(testTask,0,9)'),false)
 c.run('setTaskTest(testTask,0,7);setTaskTest(testTask,1,1)')
 assert.equal(c.run('taskProgress(testTask).count'),2)
 assert.equal(c.run('testTask.done'),false)
 assert.equal(c.run('db.books[0].n'),3)
 assert.match(c.run('task(testTask)'),/1 test kaldı/)
 assert.match(c.run('taskChecklist(testTask,db.books[0])'),/3 test<.*1 kaldı/)
 assert.doesNotMatch(c.run('task(testTask)'),/test-ring|2 \/ 3/)
 assert.doesNotMatch(c.run('task(testTask)'),/data-act="toggle:/)
 c.run('setTaskTest(testTask,0,2)')
 assert.equal(c.run('testTask.done'),true)
 assert.equal(c.run('taskProgress(db.tasks[1]).count'),0)
 assert.equal(c.run('db.tasks[1].done'),false)
 c.run('setTaskTest(testTask,0,7)')
 assert.equal(c.run('db.tasks.length'),1)
 assert.equal(c.run('taskProgress(testTask).count'),2)
 assert.equal(c.run('db.books[0].outline[0].marks.join()'),'2,4')
 assert.equal(c.run('db.books[0].n'),3)
 assert.equal(c.run("taskSelection(db.books[0],new Map([['l',new Set([2,3])]]),testTask)[0].checked.join()"),'2')
})

test('Geri alma elle veya başka görevle işaretli testi silmez, kaynak düzeltmesi kalıcıdır',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const sourceLine={id:id(),name:'Sayılar',chapter:'',n:1,total:4}
 const sourceBook={id:id(),s:0,name:'Orijinal',unit:'test',n:1,total:4,outline:[sourceLine]}
 db.books=[sourceBook]
 db.tasks=[1,2].map(()=>({id:id(),s:0,src:'Orijinal',bookId:sourceBook.id,name:'Orijinal',min:0,d:now(),done:false,picks:[{lineId:sourceLine.id,marks:[1,2,4,5]}]}))
 const [a,b]=db.tasks
 setTaskTest(a,0,1);setTaskTest(a,0,1);setTaskTest(a,0,5)
 setTaskTest(a,0,2);setTaskTest(b,0,2);setTaskTest(a,0,2)`)
 assert.equal(c.run('sourceLine.marks.join()'),'1,2')
 c.run('setTaskTest(b,0,2)')
 assert.equal(c.run('sourceLine.marks.join()'),'1')
 c.run(`setTaskTest(a,0,4);save=()=>{};render=()=>{}
 const flipMark=()=>resourceAction('testMark',sourceBook.id,sourceLine.id,4)
 flipMark();flipMark();setTaskTest(a,0,4)`)
 assert.equal(c.run('sourceLine.marks.join()'),'1,4')
 assert.equal(c.run('valid(db)'),true)
 c.run('a.picks[0].checked=[2,5];delete a.sourceApplied')
 await c.run('upgrade(db)')
 assert.equal(c.run('sourceLine.marks.join()'),'1,2,4')
 c.run("resourceAction('testMark',sourceBook.id,sourceLine.id,2)")
 await c.run('upgrade(db)')
 assert.equal(c.run('sourceLine.marks.join()'),'1,4')
 assert.equal(c.run('valid(db)'),true)
})

test('İki cihaz aynı kaynak testini farklı görevlerden geri alınca son işaret de kalkar',async t=>{
 const c=await client(t)
 c.run(`db=seed()
 const bookKey=id(),lineKey=id()
 db.books=[{id:bookKey,name:'Kitap',unit:'test',s:0,n:0,total:2,outline:[{id:lineKey,name:'Konu',chapter:'',n:0,total:2}]}]
 db.tasks=[1,2].map(()=>({id:id(),s:0,src:'Kitap',bookId:bookKey,name:'Kitap',min:0,d:now(),done:false,picks:[{lineId:lineKey,marks:[1,2]}]}))
 for(const row of db.tasks)setTaskTest(row,0,1)
 const sharedBase=db,leftSide=cloneState(db),rightSide=cloneState(db)
 db=leftSide;setTaskTest(db.tasks[0],0,1)
 db=rightSide;setTaskTest(db.tasks[1],0,1)
 db=mergeSnapshots(sharedBase,leftSide,rightSide)`)
 assert.equal(c.run('db.books[0].n'),0)
 assert.equal(c.run('valid(db)'),true)
})

test('Eski tamamlanmış görevde bir işareti kaldırmak kalan testleri korur',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.tasks=[{id:id(),done:true,s:0,name:'Eski',d:now(),src:'Eski kitap',min:0,picks:[{lineId:'x',marks:[1,2]},{lineId:'y',marks:[4]}]}]
 setTaskTest(db.tasks[0],0,2)`)
 assert.equal(c.run('db.tasks[0].done'),false)
 assert.equal(c.run('taskProgress(db.tasks[0]).count'),2)
 assert.equal(c.run('valid(db)'),true)
})

test('Ayrı cihazlarda işaretlenen görev testleri birleşir ve tek yineleme oluşturur',async t=>{
 const c=await client(t)
 c.run(`const beforeChecks=seed()
 beforeChecks.tasks=[{id:id(),s:0,name:'Orijinal',d:now(),src:'Orijinal',bookId:'b',done:false,min:0,repeat:'week',picks:[{lineId:'x',marks:[1,4]}]}]
 const linkedBook=id(),linkedLine=id()
 beforeChecks.books=[{id:linkedBook,name:'Orijinal',unit:'test',s:0,n:0,total:5,outline:[{id:linkedLine,name:'Sayılar',chapter:'',n:0,total:5}]}]
 beforeChecks.tasks[0].bookId=linkedBook
 beforeChecks.tasks[0].picks[0].lineId=linkedLine
 const firstCheck=cloneState(beforeChecks),secondCheck=cloneState(beforeChecks)
 db=firstCheck;setTaskTest(db.tasks[0],0,1)
 db=secondCheck;setTaskTest(db.tasks[0],0,4)
 db=mergeSnapshots(beforeChecks,firstCheck,secondCheck)`)
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('db.tasks[0].done'),true)
 assert.equal(c.run('db.tasks[0].picks[0].checked.join()'),'1,4')
 assert.equal(c.run('db.books[0].outline[0].taskMarks.join()'),'1,4')
 assert.equal(c.run('db.books[0].n'),2)
 assert.equal(c.run('taskProgress(db.tasks[1]).count'),0)
})

test('Günlük hedef düzenlemesi saat-dakika seçicisini açar',async t=>{
 const c=await client(t)
 c.run('db=seed();db.goal=150')
 assert.match(c.run('home()'),/data-act="goals"/)
 c.run('openDailyGoal()')
 const html=c.run('dlg.innerHTML')
 assert.match(html,/role="spinbutton"/)
 assert.match(html,/name="h" value="2"/)
 assert.match(html,/name="m" value="30"/)
 assert.doesNotMatch(html,/goalOrb|goal-orb|Alanım|Hedef sıralama|Hedef bölüm/)
})

test('Gece yarısına taşan oturumda seçilen ders her iki güne de yazılır',async t=>{
 const c=await client(t)
 c.run(`db=seed();const midnight=date(now()).setHours(0,0,0,0);db.timer.parts=[[midnight-60000,midnight+120000,19]]
 recordTimer(timerIdentity(db.timer),0)`)
 assert.equal(c.run('db.sessions.length'),2)
 assert.equal(c.run('db.sessions.every(x=>x.s===0)'),true)
 assert.equal(c.run('sum(db.sessions.map(x=>x.ms))'),180000)
})

test('G1 grup göçü tekrar güvenli, kimlik ve izinler sızdırmaz',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const studyBefore=DB.prepare('SELECT COUNT(*) AS n FROM study').first()
 const schema=readFileSync(new URL('./groups/schema.sql',import.meta.url),'utf8')
 const raw=new DatabaseSync(':memory:')
 raw.exec('CREATE TABLE study (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL, changed INTEGER NOT NULL) WITHOUT ROWID;')
 raw.exec(schema);raw.exec(schema)
 assert.equal(raw.prepare("SELECT name FROM sqlite_master WHERE name='study'").get().name,'study')
 raw.close()
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-student-a'))
 const tokenB=await sign(baseClaims('uid-student-b'))
 const groups=(payload,token=tokenA,headers={})=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json',...headers},body:JSON.stringify(payload)}),env,{jwks})
 assert.equal((await apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{'content-type':'application/json'},body:'{"action":"profile"}'}),env,{jwks})).status,403)
 assert.equal((await groups({action:'profile'},'bad-token')).status,401)
 const profile=await (await groups({action:'profile'})).json()
 assert.equal(profile.profile.share.live,false)
 assert.equal(profile.profile.share.rank,false)
 assert.equal(typeof profile.meter.rowsRead,'number')
 const leaked=JSON.stringify(profile)
 assert.doesNotMatch(leaked,/uid-student-a|firebase:|@example\.test/)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM study').first().n,studyBefore.n)
 const created=await (await groups({action:'create',name:'Deneme',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal(created.role,'founder')
 const listed=await (await groups({action:'list'})).json()
 assert.equal(listed.groups.length,1)
 const own=await (await groups({action:'get',groupId:created.groupId})).json()
 assert.equal(own.members[0].status,'idle')
 assert.equal(own.members[0].live,null)
 assert.doesNotMatch(JSON.stringify(own),/uid-student-a|account_id|founder_account_id/)
 const outsider=await groups({action:'get',groupId:created.groupId},tokenB)
 assert.equal(outsider.status,200)
 const outsiderBody=await outsider.json()
 assert.equal(outsiderBody.group.id,created.groupId)
 assert.equal(outsiderBody.members,undefined)
 assert.doesNotMatch(JSON.stringify(outsiderBody),/nickname|avatarKey|uid-student/)
 const again=await (await groups({action:'profile'})).json()
 assert.equal(again.profile.profileId,profile.profile.profileId)
 const shared=await (await groups({action:'share',live:true,lesson:false,profile:false,subjects:false,rank:false,goal:false})).json()
 assert.equal(shared.profile.share.live,true)
 const visible=await (await groups({action:'get',groupId:created.groupId})).json()
 assert.equal(visible.members[0].status,'idle')
 assert.ok(visible.meter.rowsRead>=1)
})

test('G1 grup WebSocket kimlik ve üyelik ister; oda hibernation kullanır',async t=>{
 const {env,jwks,tokenA,tokenB}=await fixture(t)
 const events=[]
 env.GROUPS={idFromName:id=>id,get:id=>({async fetch(url,init){
  const path=new URL(url).pathname
  if(path==='/subscribe'){
   events.push({id,path,member:init.headers['X-Odak-Member']})
   return {status:101}
  }
  if(path==='/live')return Response.json({presence:{}})
  events.push({id,path,payload:JSON.parse(init.body||'{}')})
  return new Response(null,{status:204})
 }})}
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'Oda',visibility:'private',joinMode:'approval',capacity:16})).json()
 const socket=(token,group=created.groupId,origin=host)=>apiHandler(new Request(host+'/api/groups/live?group='+group,{headers:{Upgrade:'websocket',Origin:origin,'Sec-WebSocket-Protocol':'odak-groups-v1, '+token}}),env,{jwks})
 assert.equal((await socket(tokenA,created.groupId,'https://elsewhere.test')).status,403)
 assert.equal((await socket('bad-token')).status,401)
 assert.equal((await socket(tokenB)).status,403)
 assert.equal((await socket(tokenA)).status,101)
 assert.equal(events.at(-2).path,'/subscribe')
 assert.equal(events.at(-1).path,'/snapshot')
 assert.equal(events.at(-1).payload.payload.members[0].status,'idle')
 const roomSource=readFileSync(new URL('./groups/worker.mjs',import.meta.url),'utf8').replace("import { DurableObject } from 'cloudflare:workers'","class DurableObject {constructor(){}}")
 const {GroupRoom,default:worker}=await import('data:text/javascript;base64,'+Buffer.from(roomSource).toString('base64'))
 assert.equal((await worker.fetch(new Request(host+'/'))).status,404)
 const member='00000000-0000-4000-8000-000000000001',messages=[],closed=[]
 const socketMock={deserializeAttachment:()=>({member,expires:Math.floor(Date.now()/1000)+60}),send:s=>messages.push(s),close:code=>closed.push(code)}
 const room=new GroupRoom({getWebSockets:tag=>tag===member||!tag?[socketMock]:[],acceptWebSocket(){}},{})
 assert.equal((await room.fetch(new Request(host+'/health'))).status,200)
 assert.equal(await (await room.fetch(new Request(host+'/health'))).text(),'odak-groups-v1')
 const denied=await room.fetch(new Request(host+'/subscribe',{headers:{Upgrade:'websocket'}}))
 assert.equal(denied.status,403)
 await room.webSocketMessage(socketMock,'ping')
 assert.equal(messages.at(-1),'pong')
 await room.webSocketMessage(socketMock,'nope')
 assert.equal(closed.at(-1),1008)
 assert.match(readFileSync(new URL('./groups/worker.mjs',import.meta.url),'utf8'),/acceptWebSocket/)
 assert.match(readFileSync(new URL('./groups/wrangler.jsonc',import.meta.url),'utf8'),/new_sqlite_classes/)
 assert.doesNotMatch(readFileSync(new URL('./groups/wrangler.jsonc',import.meta.url),'utf8'),/odak-yks-db|odak-realtime/)
})

test('G2 kurucu üye, 3 grup, kapasite, onay, yarış ve idempotency',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokens={}
 for(const uid of ['founder','a','b','c','d','e','f','g','h','i','j'])tokens[uid]=await sign(baseClaims('uid-'+uid))
 const groups=(payload,uid='founder')=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+tokens[uid],'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 assert.equal((await groups({action:'create',name:'Kotu',visibility:'public',joinMode:'open',capacity:10})).status,400)
 const first=await (await groups({action:'create',name:'Bir',visibility:'public',joinMode:'open',capacity:8,idempotencyKey:'create-key-01'})).json()
 assert.equal(first.role,'founder')
 const replay=await (await groups({action:'create',name:'Bir',visibility:'public',joinMode:'open',capacity:8,idempotencyKey:'create-key-01'})).json()
 assert.equal(replay.groupId,first.groupId)
 const own=await (await groups({action:'get',groupId:first.groupId})).json()
 assert.equal(own.me.role,'founder')
 assert.equal(own.group.memberCount,1)
 assert.equal(own.members.length,1)
 for(const name of ['Iki','Uc'])assert.equal((await groups({action:'create',name,visibility:'public',joinMode:'open',capacity:16})).status,200)
 assert.equal((await groups({action:'create',name:'Dort',visibility:'public',joinMode:'open',capacity:24})).status,409)
 const raced=await Promise.all([1,2,3,4].map(n=>groups({action:'create',name:'Yaris'+n,visibility:'public',joinMode:'open',capacity:8},'a')))
 assert.equal(raced.filter(r=>r.status===200).length,3)
 assert.equal(raced.filter(r=>r.status===409).length,1)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_members WHERE account_id=(SELECT account_id FROM group_members WHERE member_id=?)').bind((await raced.find(r=>r.status===200).json()).memberId).first().n,3)
 const open=await (await groups({action:'create',name:'Acik',visibility:'public',joinMode:'open',capacity:8},'b')).json()
 const joiners=['c','d','e','f','g','h','i']
 for(const uid of joiners)assert.equal((await groups({action:'join',groupId:open.groupId},uid)).status,200)
 const full=await groups({action:'join',groupId:open.groupId},'j')
 assert.equal(full.status,409)
 assert.equal((await full.json()).error,'group_full')
 assert.equal(DB.prepare('SELECT member_count FROM groups WHERE id=?').bind(open.groupId).first().member_count,8)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id=?').bind(open.groupId).first().n,8)
 const lastSeat=await (await groups({action:'create',name:'SonYer',visibility:'public',joinMode:'open',capacity:8},'c')).json()
 for(const uid of ['d','e','f','g','h','i'])assert.equal((await groups({action:'join',groupId:lastSeat.groupId},uid)).status,200)
 const compete=await Promise.all(['j','b'].map(uid=>groups({action:'join',groupId:lastSeat.groupId,idempotencyKey:'join-'+uid+'-01'},uid)))
 assert.equal(compete.filter(r=>r.status===200).length,1)
 assert.equal(compete.filter(r=>r.status===409).length,1)
 assert.equal(DB.prepare('SELECT member_count FROM groups WHERE id=?').bind(lastSeat.groupId).first().member_count,8)
 const winnerIndex=compete.findIndex(r=>r.status===200)
 const winnerUid=winnerIndex===0?'j':'b'
 const winnerBody=await compete[winnerIndex].json()
 const replayJoin=await (await groups({action:'join',groupId:lastSeat.groupId,idempotencyKey:'join-'+winnerUid+'-01'},winnerUid)).json()
 assert.equal(replayJoin.memberId,winnerBody.memberId)
 const gated=await (await groups({action:'create',name:'Onay',visibility:'public',joinMode:'approval',capacity:8},'d')).json()
 const pending=await (await groups({action:'join',groupId:gated.groupId},'e')).json()
 assert.equal(pending.status,'pending')
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id=?').bind(gated.groupId).first().n,1)
 assert.equal((await groups({action:'create',name:'E2',visibility:'private',joinMode:'open',capacity:8},'e')).status,200)
 const blocked=await groups({action:'approve',groupId:gated.groupId,requestId:pending.requestId},'d')
 assert.equal(blocked.status,409)
 assert.equal((await blocked.json()).error,'group_limit')
 assert.equal(DB.prepare("SELECT status FROM group_join_requests WHERE id=?").bind(pending.requestId).first().status,'pending')
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id=?').bind(gated.groupId).first().n,1)
})

test('G3 açık/özel grup, davet yenileme, arama ve sayfalama',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g3-a')),tokenB=await sign(baseClaims('uid-g3-b')),tokenC=await sign(baseClaims('uid-g3-c'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const open=await (await groups({action:'create',name:'Acik TYT',visibility:'public',joinMode:'open',capacity:8,category:'tyt'})).json()
 const gated=await (await groups({action:'create',name:'Onayli',visibility:'public',joinMode:'approval',capacity:16})).json()
 const secret=await (await groups({action:'create',name:'Gizli Ada',visibility:'private',joinMode:'open',capacity:8})).json()
 assert.equal(typeof secret.inviteCode,'string')
 assert.equal((await groups({action:'join',groupId:open.groupId},tokenB)).status,200)
 const pending=await (await groups({action:'join',groupId:gated.groupId},tokenB)).json()
 assert.equal(pending.status,'pending')
 assert.equal((await groups({action:'join',groupId:secret.groupId},tokenB)).status,403)
 const discovered=await (await groups({action:'discover',q:'Acik',page:1,pageSize:10},tokenB)).json()
 assert.equal(discovered.groups.some(g=>g.id===open.groupId),true)
 assert.equal(discovered.groups.some(g=>g.id===secret.groupId),false)
 assert.doesNotMatch(JSON.stringify(discovered),/nickname|avatarKey|inviteCode|uid-g3/)
 const sneaky=await (await groups({action:'discover',q:'%',page:1,pageSize:10},tokenB)).json()
 assert.equal(sneaky.groups.some(g=>g.id===secret.groupId),false)
 const page1=await (await groups({action:'discover',page:1,pageSize:1},tokenB)).json()
 assert.equal(page1.groups.length,1)
 assert.equal(page1.hasMore,true)
 assert.equal((await groups({action:'get',groupId:secret.groupId},tokenB)).status,403)
 const resolved=await (await groups({action:'resolveInvite',inviteCode:secret.inviteCode},tokenB)).json()
 assert.equal(resolved.group.id,secret.groupId)
 assert.equal(resolved.group.visibility,'private')
 assert.equal((await groups({action:'join',groupId:secret.groupId,inviteCode:secret.inviteCode},tokenB)).status,200)
 const renewed=await (await groups({action:'invite',groupId:secret.groupId,renew:true})).json()
 assert.equal(typeof renewed.inviteCode,'string')
 assert.notEqual(renewed.inviteCode,secret.inviteCode)
 assert.equal((await groups({action:'resolveInvite',inviteCode:secret.inviteCode},tokenC)).status,403)
 assert.equal((await groups({action:'join',groupId:secret.groupId,inviteCode:secret.inviteCode},tokenC)).status,403)
 assert.equal((await groups({action:'join',groupId:secret.groupId,inviteCode:renewed.inviteCode},tokenC)).status,200)
 for(let i=0;i<8;i++)assert.equal((await groups({action:'resolveInvite',inviteCode:'yanlis-kod-'+i},tokenA)).status,403)
 assert.equal((await groups({action:'resolveInvite',inviteCode:renewed.inviteCode},tokenA)).status,429)
})

test('G4 Gruplarım kartları, 3 hak, oluşturma alanları ve oda/sıralama sekmeleri',async t=>{
 const server=await fixture(t),seeded=await client(t,{server})
 await seeded.run(`(async()=>{await api('save',await packBytes(JSON.stringify(seed())),0)})()`)
 const c=await client(t,{server})
 await c.authResult()
 c.run('location.hash="#gruplar";render()')
 await c.run('refreshGroups()')
 const html=c.run('main.innerHTML')
 assert.match(html,/0 \/ 3/)
 assert.match(html,/Grup oluştur/)
 assert.match(html,/Keşfet/)
 assert.match(html,/Paylaşım açık tekil üye: 0/)
 c.run('groupState.view="create";render()')
 const form=c.run('main.innerHTML')
 assert.match(form,/name="iconKey"/)
 assert.match(form,/name="category"/)
 assert.match(form,/name="capacity"/)
 assert.match(form,/name="visibility"/)
 assert.match(form,/name="joinMode"/)
 assert.match(form,/name="description"/)
 const first=await c.run(`groupsApi({action:'create',name:'Ada',description:'Deneme grubu',iconKey:'book',category:'tyt',capacity:8,visibility:'public',joinMode:'open'})`)
 await c.run(`groupsApi({action:'share',live:true,lesson:false,profile:false,subjects:false,rank:false,goal:false})`)
 await c.run(`groupsApi({action:'create',name:'Efe',description:'İkinci',iconKey:'star',category:'ayt',capacity:16,visibility:'private',joinMode:'open'})`)
 c.run('groupState.view="home";groupState.home=null')
 await c.run('refreshGroups()')
 const cards=c.run('main.innerHTML')
 assert.match(cards,/2 \/ 3/)
 assert.match(cards,/Ada/)
 assert.match(cards,/1 \/ 8/)
 assert.match(cards,/Kurucu/)
 assert.match(cards,/Paylaşım açık: 1/)
 assert.match(cards,/Paylaşım açık tekil üye: 1/)
 assert.match(cards,/Haftalık hedef yok/)
 assert.equal(first.role,'founder')
 c.run('groupState.view="detail";groupState.detailId='+JSON.stringify(first.groupId)+';groupState.tab="room"')
 await c.run('refreshGroups()')
 assert.match(c.run('main.innerHTML'),/Çalışma odası/)
 assert.match(c.run('main.innerHTML'),/Aktif oturum yok|Durum paylaşmıyor/)
 c.run('groupState.tab="rank";render()')
 assert.match(c.run('main.innerHTML'),/Sıralama/)
 c.navigator.onLine=false
 await c.run('refreshGroups()')
 assert.match(c.run('main.innerHTML'),/Kişisel çalışman devam eder/)
 c.run('location.hash="#bugun";render()')
 assert.match(c.run('main.innerHTML'),/Kronometre|Bugünün planı/)
 assert.equal(c.run('!!db'),true)
})

test('G5 ayrı takma ad, varsayılan avatar, ortak grup erişimi ve opt-in izinler',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g5-a')),tokenB=await sign(baseClaims('uid-g5-b')),tokenC=await sign(baseClaims('uid-g5-c'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'G5',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 assert.equal((await groups({action:'updateProfile',nickname:'ada@mail.test',avatarKey:'default'})).status,400)
 const saved=await (await groups({action:'updateProfile',nickname:'AdaOdak',avatarKey:'gelecek-karakter'})).json()
 assert.equal(saved.profile.nickname,'AdaOdak')
 assert.equal(saved.profile.avatarKey,'gelecek-karakter')
 assert.equal(saved.profile.share.profile,false)
 assert.equal(saved.profile.share.subjects,false)
 const own=await (await groups({action:'get',groupId:created.groupId})).json()
 const memberId=own.members.find(m=>m.nickname==='AdaOdak').memberId
 const hidden=await (await groups({action:'memberProfile',groupId:created.groupId,memberId},tokenB)).json()
 assert.equal(hidden.profile.profileShared,false)
 assert.equal(hidden.profile.nickname,'')
 assert.equal(hidden.profile.stats,undefined)
 assert.doesNotMatch(JSON.stringify(hidden),/uid-g5-a|firebase:|@|account_id/)
 assert.equal((await groups({action:'share',live:false,lesson:false,profile:true,subjects:false,rank:false,goal:false})).status,200)
 const visible=await (await groups({action:'memberProfile',groupId:created.groupId,memberId},tokenB)).json()
 assert.equal(visible.profile.nickname,'AdaOdak')
 assert.equal(visible.profile.avatarKey,'gelecek-karakter')
 assert.equal(typeof visible.profile.stats.today,'number')
 assert.equal(visible.profile.subjects,undefined)
 assert.equal((await groups({action:'share',live:false,lesson:false,profile:true,subjects:true,rank:false,goal:false})).status,200)
 const withSubjects=await (await groups({action:'memberProfile',groupId:created.groupId,memberId},tokenB)).json()
 assert.equal(typeof withSubjects.profile.subjects,'object')
 assert.equal((await groups({action:'memberProfile',groupId:created.groupId,memberId},tokenC)).status,403)
 const idA=createHash('sha256').update('firebase:uid-g5-a').digest('hex')
 const idB=createHash('sha256').update('firebase:uid-g5-b').digest('hex')
 DB.prepare('INSERT INTO group_blocks(blocker_account_id,blocked_account_id,created) VALUES(?,?,?)').bind(idA,idB,1).run()
 assert.equal((await groups({action:'memberProfile',groupId:created.groupId,memberId},tokenB)).status,403)
 const outsider=await groups({action:'get',groupId:created.groupId},tokenC)
 assert.doesNotMatch(JSON.stringify(await outsider.json()),/AdaOdak|nickname|avatarKey/)
 const c=await client(t)
 assert.match(c.run('renderAvatar("default")'),/social-avatar/)
 assert.equal(c.run('renderAvatar("gelecek-karakter")'),c.run('renderAvatar("default")'))
})

test('G6 tek kronometre, oda presence, filtre, hibernation ve sınırlı fallback',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const rooms=new Map()
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32),GROUPS:{idFromName:id=>id,get:id=>{
  if(!rooms.has(id))rooms.set(id,{presence:{},kicked:[]})
  const room=rooms.get(id)
  return {async fetch(url,init={}){
   const path=new URL(url).pathname
   if(path==='/subscribe')return {status:101}
   if(path==='/live')return Response.json({presence:room.presence})
   if(path==='/presence'){
    const body=JSON.parse(init.body)
    room.presence[body.member]={status:body.status,start:body.start,lesson:body.lesson,updatedAt:body.updatedAt,eventId:body.eventId}
    return Response.json({presence:room.presence})
   }
   if(path==='/kick'){room.kicked.push(JSON.parse(init.body).member);return new Response(null,{status:204})}
   return new Response(null,{status:204})
  }}
 }}}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g6-a')),tokenB=await sign(baseClaims('uid-g6-b')),tokenC=await sign(baseClaims('uid-g6-c'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'Oda6',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 assert.equal((await groups({action:'presence',status:'studying',start:Date.now()-5000,lesson:3,eventId:'eventg6a'},tokenC)).status,200)
 const hidden=await (await groups({action:'get',groupId:created.groupId},tokenB)).json()
 const founder=hidden.members.find(m=>m.role==='founder')
 assert.equal(founder.status,'hidden')
 assert.equal(founder.live,null)
 await groups({action:'share',live:true,lesson:false,profile:false,subjects:false,rank:false,goal:false})
 const started=Date.now()-8000
 assert.equal((await groups({action:'presence',status:'studying',start:started,lesson:3,eventId:'eventg6b'})).status,200)
 const shared=await (await groups({action:'room',groupId:created.groupId},tokenB)).json()
 const live=shared.members.find(m=>m.role==='founder')
 assert.equal(live.status,'studying')
 assert.equal(live.live.lesson,null)
 assert.ok(live.live.start===started)
 await groups({action:'share',live:true,lesson:true,profile:false,subjects:false,rank:false,goal:false})
 assert.equal((await groups({action:'presence',status:'break',start:0,lesson:3,eventId:'eventg6c'})).status,200)
 const paused=await (await groups({action:'get',groupId:created.groupId},tokenB)).json()
 assert.equal(paused.members.find(m=>m.role==='founder').status,'break')
 assert.equal(paused.members.find(m=>m.role==='founder').live.lesson,3)
 const room=[...rooms.values()][0]
 room.presence[live.memberId].updatedAt=Date.now()-120000
 const stale=await (await groups({action:'room',groupId:created.groupId},tokenB)).json()
 assert.equal(stale.members.find(m=>m.role==='founder').status,'stale')
 assert.equal((await groups({action:'room',groupId:created.groupId},tokenC)).status,403)
 assert.doesNotMatch(JSON.stringify(shared),/uid-g6-a|account_id|firebase:/)
 const studyBefore=DB.prepare('SELECT COUNT(*) AS n FROM study').first().n
 await groups({action:'presence',status:'studying',start:Date.now(),lesson:1,eventId:'eventg6d'})
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM study').first().n,studyBefore)
 const roomSource=readFileSync(new URL('./groups/worker.mjs',import.meta.url),'utf8')
 assert.match(roomSource,/acceptWebSocket/)
 assert.match(roomSource,/\/kick/)
 assert.doesNotMatch(readFileSync(new URL('./groups.js',import.meta.url),'utf8'),/setInterval\([^)]*groupsApi/)
 const c=await client(t)
 assert.equal(c.run('typeof groupsPresenceChanged'),'function')
 assert.equal(c.run('typeof syncGroupRoom'),'function')
})

test('G7 doğrulanmış süre, sıralama, dönem, tekilleştirme ve ölçüm',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g7-a')),tokenB=await sign(baseClaims('uid-g7-b'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const g1=await (await groups({action:'create',name:'G7a',visibility:'public',joinMode:'open',capacity:8})).json()
 const g2=await (await groups({action:'create',name:'G7b',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:g1.groupId},tokenB)).status,200)
 assert.equal((await groups({action:'timerFinish',sessionId:'00000000-0000-4000-8000-000000000099'})).status,409)
 const started=await (await groups({action:'timerStart',timerRun:'timer:g7-run-1',lesson:4})).json()
 assert.equal(typeof started.sessionId,'string')
 assert.equal((await groups({action:'timerStart',timerRun:'timer:g7-run-1',lesson:4})).status,200)
 const again=await (await groups({action:'timerStart',timerRun:'timer:g7-run-1'})).json()
 assert.equal(again.sessionId,started.sessionId)
 await groups({action:'timerPause',sessionId:started.sessionId})
 await groups({action:'timerResume',sessionId:started.sessionId})
 const finished=await (await groups({action:'timerFinish',sessionId:started.sessionId})).json()
 assert.equal(finished.verified,true)
 assert.ok(finished.meter.rowsRead>=1)
 assert.ok(finished.meter.rowsWritten>=1)
 const dup=await (await groups({action:'timerFinish',sessionId:started.sessionId})).json()
 assert.equal(dup.duplicate,true)
 const daily=DB.prepare('SELECT COUNT(*) AS n, SUM(ms) AS ms FROM social_daily').first()
 assert.equal(daily.n,1)
 const rankHidden=await (await groups({action:'rank',groupId:g1.groupId,period:'day'},tokenB)).json()
 assert.equal(rankHidden.rows.some(r=>!r.self),false)
 await groups({action:'share',live:false,lesson:false,profile:true,subjects:true,rank:true,goal:false})
 const rank=await (await groups({action:'rank',groupId:g1.groupId,period:'week'},tokenB)).json()
 assert.ok(rank.rows.length>=1)
 assert.ok(rank.meter.rowsRead>=1)
 assert.equal(rank.range.start<=rank.range.end,true)
 const month=await (await groups({action:'rank',groupId:g1.groupId,period:'month'},tokenB)).json()
 assert.equal(month.period,'month')
 const other=await (await groups({action:'rank',groupId:g2.groupId,period:'day'})).json()
 assert.equal(other.rows.find(r=>r.self).ms,rank.rows.find(r=>r.nickname!==undefined&&r.self)?.ms||other.rows.find(r=>r.self).ms)
 const profile=await (await groups({action:'memberProfile',groupId:g1.groupId,memberId:(await (await groups({action:'get',groupId:g1.groupId})).json()).me.memberId},tokenB)).json()
 assert.equal(typeof profile.profile.stats.today,'number')
 assert.equal(profile.profile.stats.last7.length,7)
 assert.equal(typeof profile.profile.subjects,'object')
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM social_timer_sessions WHERE verified=1').first().n,1)
 assert.doesNotMatch(JSON.stringify(rank),/uid-g7|account_id|firebase:/)
})

test('G8 haftalık hedef, yetki, izinli katkı, arşiv ve ayrılma',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g8-a')),tokenB=await sign(baseClaims('uid-g8-b'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'G8',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 assert.equal((await groups({action:'goalSet',groupId:created.groupId,targetMs:3600000},tokenB)).status,403)
 const set=await (await groups({action:'goalSet',groupId:created.groupId,targetMs:3600000})).json()
 assert.equal(set.goal.targetMs,3600000)
 const idA=createHash('sha256').update('firebase:uid-g8-a').digest('hex')
 const idB=createHash('sha256').update('firebase:uid-g8-b').digest('hex')
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 DB.prepare('INSERT INTO social_daily(account_id,day,ms,subjects) VALUES(?,?,?,?)').bind(idA,today,600000,'{}').run()
 DB.prepare('INSERT INTO social_daily(account_id,day,ms,subjects) VALUES(?,?,?,?)').bind(idB,today,600000,'{}').run()
 const hidden=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(hidden.goal.progressMs,0)
 await groups({action:'share',live:false,lesson:false,profile:false,subjects:false,rank:false,goal:true})
 const shared=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(shared.goal.progressMs,600000)
 await groups({action:'share',live:false,lesson:false,profile:false,subjects:false,rank:false,goal:true},tokenB)
 const both=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(both.goal.progressMs,1200000)
 assert.equal((await groups({action:'leave',groupId:created.groupId})).status,409)
 assert.equal((await groups({action:'leave',groupId:created.groupId},tokenB)).status,200)
 const afterLeave=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(afterLeave.goal.progressMs,600000)
 await groups({action:'goalSet',groupId:created.groupId,targetMs:7200000})
 const updated=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(updated.goal.targetMs,7200000)
 await groups({action:'goalClear',groupId:created.groupId})
 const archived=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(archived.goal,null)
 assert.equal(archived.archive.length>=1,true)
 assert.equal(archived.archive[0].targetMs,7200000)
 assert.equal((await groups({action:'goalGet',groupId:created.groupId},tokenB)).status,403)
})

test('G9 grup başarıları kalıcı ve idempotent',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g9-a')),tokenB=await sign(baseClaims('uid-g9-b'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'G9',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 await groups({action:'share',live:false,lesson:false,profile:false,subjects:false,rank:false,goal:true})
 await groups({action:'share',live:false,lesson:false,profile:false,subjects:false,rank:false,goal:true},tokenB)
 const idA=createHash('sha256').update('firebase:uid-g9-a').digest('hex')
 const idB=createHash('sha256').update('firebase:uid-g9-b').digest('hex')
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 DB.prepare('INSERT INTO social_daily(account_id,day,ms,subjects) VALUES(?,?,?,?)').bind(idA,today,120000,'{}').run()
 DB.prepare('INSERT INTO social_daily(account_id,day,ms,subjects) VALUES(?,?,?,?)').bind(idB,today,120000,'{}').run()
 await groups({action:'goalSet',groupId:created.groupId,targetMs:60000})
 const first=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(first.goal.status,'done')
 assert.deepEqual(first.achievements.map(a=>a.key).sort(),['first_step','team_spirit'])
 await groups({action:'goalGet',groupId:created.groupId})
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_achievements').first().n,2)
 const now=Math.floor(Date.now()/1000)
 DB.prepare("INSERT INTO group_goals(id,group_id,week_start,target_ms,started_at,progress_ms,status,created_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind('00000000-0000-4000-8000-000000000091',created.groupId,'2026-12-07',60000,now,60000,'done',idA,now,now).run()
 DB.prepare("INSERT INTO group_goals(id,group_id,week_start,target_ms,started_at,progress_ms,status,created_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind('00000000-0000-4000-8000-000000000092',created.groupId,'2026-12-14',60000,now,60000,'done',idA,now,now).run()
 await groups({action:'goalGet',groupId:created.groupId})
 const later=await (await groups({action:'goalGet',groupId:created.groupId})).json()
 assert.equal(later.achievements.some(a=>a.key==='together'),true)
 assert.equal(later.achievements.some(a=>a.key==='steady'),true)
 assert.equal(DB.prepare("SELECT COUNT(*) AS n FROM group_achievements WHERE achievement_key='first_step'").first().n,1)
 assert.doesNotMatch(JSON.stringify(later),/satın|rekor|ceza|uid-g9/)
})

test('G10 yetki matrisi, üyelik, devir, silme ve yarış',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g10-a')),tokenB=await sign(baseClaims('uid-g10-b')),tokenC=await sign(baseClaims('uid-g10-c')),tokenD=await sign(baseClaims('uid-g10-d'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'G10',visibility:'public',joinMode:'approval',capacity:8})).json()
 const pendingB=await (await groups({action:'join',groupId:created.groupId},tokenB)).json()
 const pendingC=await (await groups({action:'join',groupId:created.groupId},tokenC)).json()
 assert.equal((await groups({action:'approve',groupId:created.groupId,requestId:pendingB.requestId},tokenB)).status,403)
 assert.equal((await groups({action:'invite',groupId:created.groupId},tokenB)).status,403)
 assert.equal((await groups({action:'updateGroup',groupId:created.groupId,capacity:16},tokenB)).status,403)
 assert.equal((await groups({action:'approve',groupId:created.groupId,requestId:pendingB.requestId})).status,200)
 assert.equal((await groups({action:'approve',groupId:created.groupId,requestId:pendingC.requestId})).status,200)
 const detail=await (await groups({action:'get',groupId:created.groupId})).json()
 const memberB=detail.members.find(m=>m.role==='member'&&m.memberId!==detail.me.memberId)
 const members=detail.members.filter(m=>m.role==='member')
 assert.equal((await groups({action:'setRole',groupId:created.groupId,memberId:members[0].memberId,role:'admin'})).status,200)
 const afterRole=await (await groups({action:'get',groupId:created.groupId})).json()
 const admin=afterRole.members.find(m=>m.role==='admin')
 const plain=afterRole.members.find(m=>m.role==='member')
 const adminToken=admin.memberId===members[0].memberId?tokenB:tokenC
 const memberToken=plain.memberId===members[0].memberId?tokenB:tokenC
 assert.equal((await groups({action:'setRole',groupId:created.groupId,memberId:plain.memberId,role:'admin'},adminToken)).status,403)
 assert.equal((await groups({action:'invite',groupId:created.groupId,renew:true},adminToken)).status,200)
 assert.equal((await groups({action:'kick',groupId:created.groupId,memberId:afterRole.me.memberId},adminToken)).status,403)
 assert.equal((await groups({action:'deleteGroup',groupId:created.groupId},adminToken)).status,403)
 assert.equal((await groups({action:'updateGroup',groupId:created.groupId,capacity:16,joinMode:'open'})).status,200)
 const updated=await (await groups({action:'get',groupId:created.groupId})).json()
 assert.equal(updated.group.capacity,16)
 assert.equal(updated.group.joinMode,'open')
 assert.equal((await groups({action:'updateGroup',groupId:created.groupId,capacity:8})).status,200)
 assert.equal((await groups({action:'leave',groupId:created.groupId})).status,409)
 assert.equal((await groups({action:'transferOffer',groupId:created.groupId,memberId:plain.memberId})).status,200)
 const offered=await (await groups({action:'get',groupId:created.groupId},memberToken)).json()
 assert.equal(offered.transfer.mine,true)
 const raced=await Promise.all([groups({action:'transferAccept',groupId:created.groupId},memberToken),groups({action:'transferAccept',groupId:created.groupId},memberToken)])
 assert.equal(raced.some(r=>r.status===200),true)
 const transferred=await (await groups({action:'get',groupId:created.groupId},memberToken)).json()
 assert.equal(transferred.me.role,'founder')
 assert.equal((await groups({action:'leave',groupId:created.groupId})).status,200)
 const kickRace=await Promise.all([groups({action:'kick',groupId:created.groupId,memberId:admin.memberId},memberToken),groups({action:'leave',groupId:created.groupId},adminToken)])
 assert.equal(kickRace.filter(r=>r.status===200).length>=1,true)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id=? AND role=?').bind(created.groupId,'founder').first().n,1)
 const idA=createHash('sha256').update('firebase:uid-g10-a').digest('hex')
 const idD=createHash('sha256').update('firebase:uid-g10-d').digest('hex')
 const save=(token,content='{"keep":true}')=>apiHandler(cloudRequest({action:'save',revision:0,format:'packed-v2',content:packRaw(content)},{},token),env,{jwks})
 assert.equal((await save(tokenA)).status,200)
 assert.equal((await save(tokenD,'{"other":true}')).status,200)
 const owned=await (await groups({action:'create',name:'Silinecek',visibility:'public',joinMode:'open',capacity:8},tokenD)).json()
 assert.equal((await groups({action:'join',groupId:owned.groupId},tokenB)).status,200)
 const erase=token=>apiHandler(cloudRequest({action:'remove',revision:1,format:'packed-v2'},{},token),env,{jwks})
 assert.deepEqual(await (await erase(tokenD)).json(),{deleted:true})
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM groups WHERE id=?').bind(owned.groupId).first().n,0)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id=?').bind(owned.groupId).first().n,0)
 assert.equal(DB.prepare('SELECT content FROM study WHERE id=?').bind(idA).first()!=null,true)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM study WHERE id=?').bind(idD).first().n,0)
 const heir=await (await groups({action:'create',name:'DevirSil',visibility:'public',joinMode:'open',capacity:8},tokenC)).json()
 assert.equal((await groups({action:'join',groupId:heir.groupId},tokenB)).status,200)
 const heirDetail=await (await groups({action:'get',groupId:heir.groupId},tokenC)).json()
 const heirMember=heirDetail.members.find(m=>m.role==='member')
 assert.equal((await groups({action:'transferOffer',groupId:heir.groupId,memberId:heirMember.memberId},tokenC)).status,200)
 assert.equal((await save(tokenC,'{"founder":true}')).status,200)
 assert.deepEqual(await (await erase(tokenC)).json(),{deleted:true})
 const kept=await (await groups({action:'get',groupId:heir.groupId},tokenB)).json()
 assert.equal(kept.me.role,'founder')
 assert.equal(kept.group.memberCount,1)
 assert.doesNotMatch(JSON.stringify(kept),/uid-g10|account_id|firebase:/)
})

test('G11 keşfet arama, kategori, kapasite, katılım ve sayfalama',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g11-a')),tokenB=await sign(baseClaims('uid-g11-b'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const tyt=await (await groups({action:'create',name:'TYT Ada',visibility:'public',joinMode:'open',capacity:8,category:'tyt'})).json()
 const ayt=await (await groups({action:'create',name:'AYT Onay',visibility:'public',joinMode:'approval',capacity:16,category:'ayt'})).json()
 const secret=await (await groups({action:'create',name:'Gizli TYT',visibility:'private',joinMode:'open',capacity:8,category:'tyt'})).json()
 await groups({action:'updateProfile',nickname:'GizliUye',avatarKey:'default'})
 const found=await (await groups({action:'discover',q:'TYT',category:'tyt',capacity:8,joinMode:'open',hasSpace:true,page:1,pageSize:10},tokenB)).json()
 assert.equal(found.groups.some(g=>g.id===tyt.groupId),true)
 assert.equal(found.groups.some(g=>g.id===ayt.groupId),false)
 assert.equal(found.groups.some(g=>g.id===secret.groupId),false)
 assert.equal(found.groups.every(g=>g.visibility==='public'),true)
 assert.doesNotMatch(JSON.stringify(found),/nickname|avatarKey|memberId|GizliUye|uid-g11|inviteCode/)
 const byJoin=await (await groups({action:'discover',joinMode:'approval',page:1,pageSize:10},tokenB)).json()
 assert.equal(byJoin.groups.some(g=>g.id===ayt.groupId),true)
 assert.equal(byJoin.groups.some(g=>g.id===tyt.groupId),false)
 assert.equal((await groups({action:'discover',capacity:10},tokenB)).status,400)
 const page1=await (await groups({action:'discover',page:1,pageSize:1},tokenB)).json()
 assert.equal(page1.groups.length,1)
 assert.equal(page1.hasMore,true)
 const page2=await (await groups({action:'discover',page:2,pageSize:1},tokenB)).json()
 assert.equal(page2.groups.length,1)
 assert.notEqual(page2.groups[0].id,page1.groups[0].id)
 const server=await fixture(t),seeded=await client(t,{server})
 await seeded.run(`(async()=>{await api('save',await packBytes(JSON.stringify(seed())),0)})()`)
 const c=await client(t,{server})
 await c.authResult()
 c.run('location.hash="#gruplar";render();groupState.view="discover"')
 await c.run('refreshGroups()')
 const html=c.run('main.innerHTML')
 assert.match(html,/name="capacity"/)
 assert.match(html,/name="joinMode"/)
 assert.match(html,/Tüm kapasiteler/)
 assert.match(html,/Doğrudan|Onaylı|Açık grup bulunamadı/)
})

test('G12 duyuru oluşturma, düzenleme, silme ve güvenli metin',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g12-a')),tokenB=await sign(baseClaims('uid-g12-b')),tokenC=await sign(baseClaims('uid-g12-c'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'G12',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 assert.equal((await groups({action:'announceSet',groupId:created.groupId,body:'Üye duyurusu'},tokenB)).status,403)
 assert.equal((await groups({action:'announceSet',groupId:created.groupId,body:''})).status,400)
 assert.equal((await groups({action:'announceSet',groupId:created.groupId,body:'x'.repeat(281)})).status,400)
 const posted=await (await groups({action:'announceSet',groupId:created.groupId,body:'<script>alert(1)</script> Kısa not'})).json()
 assert.equal(typeof posted.id,'string')
 const listed=await (await groups({action:'announceList',groupId:created.groupId},tokenB)).json()
 assert.equal(listed.announcements.length,1)
 assert.equal(listed.announcements[0].body,'<script>alert(1)</script> Kısa not')
 assert.equal(listed.announcements[0].reportable,true)
 assert.equal(listed.canEdit,false)
 assert.doesNotMatch(JSON.stringify(listed),/uid-g12|account_id|created_by|firebase:/)
 assert.equal((await groups({action:'announceList',groupId:created.groupId},tokenC)).status,403)
 const detail=await (await groups({action:'get',groupId:created.groupId})).json()
 const memberB=detail.members.find(m=>m.role==='member')
 assert.equal((await groups({action:'setRole',groupId:created.groupId,memberId:memberB.memberId,role:'admin'})).status,200)
 assert.equal((await groups({action:'announceSet',groupId:created.groupId,id:posted.id,body:'Güncel not'},tokenB)).status,200)
 const edited=await (await groups({action:'announceList',groupId:created.groupId})).json()
 assert.equal(edited.announcements[0].body,'Güncel not')
 assert.equal(edited.canEdit,true)
 assert.equal((await groups({action:'announceDelete',groupId:created.groupId,id:posted.id},tokenB)).status,200)
 const empty=await (await groups({action:'announceList',groupId:created.groupId},tokenB)).json()
 assert.equal(empty.announcements.length,0)
 assert.equal((await groups({action:'chat',groupId:created.groupId,body:'merhaba'})).status,400)
 assert.equal((await groups({action:'dm',groupId:created.groupId,body:'merhaba'})).status,400)
})

test('G13 gizlilik varsayılanları, paylaşım kapatma ve erişim denetimi',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g13-a')),tokenB=await sign(baseClaims('uid-g13-b')),tokenC=await sign(baseClaims('uid-g13-c'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const profile=await (await groups({action:'profile'})).json()
 assert.deepEqual(profile.profile.share,{live:false,lesson:false,profile:false,subjects:false,rank:false,goal:false})
 const created=await (await groups({action:'create',name:'G13',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 await groups({action:'updateProfile',nickname:'AdaG13',avatarKey:'default'})
 await groups({action:'share',live:true,lesson:true,profile:true,subjects:true,rank:true,goal:true})
 assert.equal((await groups({action:'presence',status:'studying',start:Date.now()-4000,lesson:2,eventId:'eventg13a'})).status,200)
 const open=await (await groups({action:'get',groupId:created.groupId},tokenB)).json()
 const founder=open.members.find(m=>m.role==='founder')
 assert.notEqual(founder.status,'hidden')
 assert.equal(founder.nickname,'AdaG13')
 const shareOff=await groups({action:'share',live:false,lesson:false,profile:false,subjects:false,rank:false,goal:false})
 assert.equal(shareOff.status,200)
 assert.equal(shareOff.headers.get('cache-control'),'no-store')
 const closed=await (await groups({action:'get',groupId:created.groupId},tokenB)).json()
 const hidden=closed.members.find(m=>m.role==='founder')
 assert.equal(hidden.status,'hidden')
 assert.equal(hidden.live,null)
 assert.equal(hidden.nickname,'')
 const rank=await (await groups({action:'rank',groupId:created.groupId,period:'day'},tokenB)).json()
 assert.equal(rank.rows.some(r=>!r.self),false)
 const idA=createHash('sha256').update('firebase:uid-g13-a').digest('hex')
 const idB=createHash('sha256').update('firebase:uid-g13-b').digest('hex')
 await groups({action:'share',live:false,lesson:false,profile:true,subjects:false,rank:true,goal:false})
 DB.prepare('INSERT INTO group_blocks(blocker_account_id,blocked_account_id,created) VALUES(?,?,?)').bind(idA,idB,1).run()
 const blockedRoom=await (await groups({action:'get',groupId:created.groupId},tokenB)).json()
 assert.equal(blockedRoom.members.find(m=>m.memberId===founder.memberId).blocked,true)
 assert.equal((await groups({action:'memberProfile',groupId:created.groupId,memberId:founder.memberId},tokenB)).status,403)
 const blockedRank=await (await groups({action:'rank',groupId:created.groupId,period:'week'},tokenB)).json()
 assert.equal(blockedRank.rows.some(r=>r.memberId===founder.memberId),false)
 assert.equal((await groups({action:'get',groupId:created.groupId},tokenC)).status,200)
 assert.equal((await groups({action:'room',groupId:created.groupId},tokenC)).status,403)
 assert.equal((await groups({action:'announceList',groupId:created.groupId},tokenC)).status,403)
 assert.equal((await groups({action:'goalGet',groupId:created.groupId},tokenC)).status,403)
 assert.equal((await groups({action:'leave',groupId:created.groupId},tokenB)).status,200)
 const left=await (await groups({action:'get',groupId:created.groupId},tokenB)).json()
 assert.equal(left.members,undefined)
 assert.equal((await groups({action:'room',groupId:created.groupId},tokenB)).status,403)
 const edited=await (await groups({action:'updateProfile',nickname:'AdaYeni',avatarKey:'default'})).json()
 assert.equal(edited.profile.nickname,'AdaYeni')
 assert.doesNotMatch(JSON.stringify(closed),/uid-g13|account_id|firebase:|@example/)
 const c=await client(t)
 c.run('groupState.view="profile";groupState.profile={nickname:"Ada",avatarKey:"default",share:{live:false,lesson:false,profile:false,subjects:false,rank:false,goal:false}}')
 const html=c.run('groupsProfileForm()')
 assert.match(html,/varsayılan kapalıdır/)
 assert.match(html,/ortak grup üyelerine/)
 assert.doesNotMatch(html,/checked/)
})

test('G14 rapor, engel, inceleme ve saklama',async t=>{
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const reviewerId=createHash('sha256').update('firebase:uid-g14-r').digest('hex')
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32),ODAK_GROUP_REVIEWERS:reviewerId}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokenA=await sign(baseClaims('uid-g14-a')),tokenB=await sign(baseClaims('uid-g14-b')),tokenR=await sign(baseClaims('uid-g14-r'))
 const groups=(payload,token=tokenA)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const created=await (await groups({action:'create',name:'G14',visibility:'public',joinMode:'open',capacity:8})).json()
 assert.equal((await groups({action:'join',groupId:created.groupId},tokenB)).status,200)
 const detail=await (await groups({action:'get',groupId:created.groupId})).json()
 const memberB=detail.members.find(m=>m.role==='member')
 assert.equal((await groups({action:'block',groupId:created.groupId,memberId:memberB.memberId})).status,200)
 const blocked=await (await groups({action:'get',groupId:created.groupId})).json()
 assert.equal(blocked.members.find(m=>m.memberId===memberB.memberId).blocked,true)
 assert.equal((await groups({action:'memberProfile',groupId:created.groupId,memberId:memberB.memberId})).status,403)
 const posted=await (await groups({action:'announceSet',groupId:created.groupId,body:'Duyuru'})).json()
 const memberReport=await (await groups({action:'report',groupId:created.groupId,kind:'member',memberId:detail.me.memberId,reason:'uygunsuz takma ad'},tokenB)).json()
 assert.equal(memberReport.status,'open')
 const groupReport=await (await groups({action:'report',groupId:created.groupId,kind:'group',reason:'grup adı'},tokenB)).json()
 const announceReport=await (await groups({action:'report',groupId:created.groupId,kind:'announcement',announcementId:posted.id,reason:'duyuru'},tokenB)).json()
 assert.equal((await groups({action:'reportList'},tokenB)).status,403)
 assert.equal((await groups({action:'reportList'})).status,403)
 const queue=await (await groups({action:'reportList'},tokenR)).json()
 assert.equal(queue.reports.length>=3,true)
 assert.doesNotMatch(JSON.stringify(queue),/uid-g14|reporter_account_id|account_id|firebase:/)
 assert.equal((await groups({action:'reportReview',id:memberReport.id,status:'reviewing'},tokenR)).status,200)
 assert.equal((await groups({action:'reportReview',id:groupReport.id,status:'closed'},tokenR)).status,200)
 assert.equal((await groups({action:'reportReview',id:announceReport.id,status:'closed'},tokenB)).status,403)
 for(let i=0;i<8;i++)await groups({action:'report',groupId:created.groupId,kind:'group',reason:'tekrar '+i},tokenA)
 assert.equal((await groups({action:'report',groupId:created.groupId,kind:'group',reason:'limit'},tokenA)).status,429)
 DB.prepare('UPDATE group_reports SET created=? WHERE id=?').bind(1,memberReport.id).run()
 await groups({action:'profile'},tokenR)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM group_reports WHERE id=?').bind(memberReport.id).first().n,0)
 assert.equal((await groups({action:'unblock',groupId:created.groupId,memberId:memberB.memberId})).status,200)
})

test('G15 kabul: tema, mobil, PWA, 3 grup, yarış, gizlilik, hedef ve ölçüm',async t=>{
 const css=readFileSync(new URL('./study.css',import.meta.url),'utf8')
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const theme=readFileSync(new URL('./theme.js',import.meta.url),'utf8')
 assert.match(css,/@media\(max-width:800px\)/)
 assert.match(css,/@media\(min-width:801px\)/)
 assert.match(css,/data-planet=mars/)
 assert.match(css,/data-planet=neptune/)
 assert.match(theme,/saturn:\[.Satürn/)
 assert.match(html,/viewport-fit=cover/)
 assert.match(readFileSync(new URL('./groups.js',import.meta.url),'utf8'),/Kişisel çalışman devam eder/)
 assert.doesNotMatch(readFileSync(new URL('./_worker.js',import.meta.url),'utf8'),/odak-yks-db/)
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const reviewerId=createHash('sha256').update('firebase:uid-g15-r').digest('hex')
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32),ODAK_GROUP_REVIEWERS:reviewerId}
 await apiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const tokens={}
 for(const uid of ['a','b','c','d','r'])tokens[uid]=await sign(baseClaims('uid-g15-'+uid))
 const groups=(payload,uid='a')=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+tokens[uid],'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const defaults=await (await groups({action:'profile'})).json()
 assert.equal(defaults.profile.share.live,false)
 for(const name of ['Bir','Iki','Uc'])assert.equal((await groups({action:'create',name,visibility:'public',joinMode:'open',capacity:8})).status,200)
 assert.equal((await groups({action:'create',name:'Dort',visibility:'public',joinMode:'open',capacity:8})).status,409)
 const raced=await Promise.all([1,2,3,4].map(n=>groups({action:'create',name:'Yaris'+n,visibility:'public',joinMode:'open',capacity:8},'b')))
 assert.equal(raced.filter(r=>r.status===200).length,3)
 const open=await (await groups({action:'create',name:'Acik15',visibility:'public',joinMode:'open',capacity:8},'c')).json()
 const gated=await (await groups({action:'create',name:'Onay15',visibility:'public',joinMode:'approval',capacity:8},'c')).json()
 const secret=await (await groups({action:'create',name:'Gizli15',visibility:'private',joinMode:'open',capacity:8},'c')).json()
 assert.equal((await groups({action:'join',groupId:open.groupId},'d')).status,200)
 const pending=await (await groups({action:'join',groupId:gated.groupId},'d')).json()
 assert.equal(pending.status,'pending')
 assert.equal((await groups({action:'approve',groupId:gated.groupId,requestId:pending.requestId},'c')).status,200)
 assert.equal((await groups({action:'join',groupId:secret.groupId},'d')).status,403)
 assert.equal((await groups({action:'join',groupId:secret.groupId,inviteCode:secret.inviteCode},'d')).status,200)
 const detail=await (await groups({action:'get',groupId:open.groupId},'c')).json()
 const memberD=detail.members.find(m=>m.role==='member')
 assert.equal((await groups({action:'setRole',groupId:open.groupId,memberId:memberD.memberId,role:'admin'},'c')).status,200)
 assert.equal((await groups({action:'goalSet',groupId:open.groupId,targetMs:3600000},'d')).status,200)
 const goal=await (await groups({action:'goalGet',groupId:open.groupId},'c')).json()
 assert.equal(goal.goal.targetMs,3600000)
 assert.ok(goal.meter.rowsRead>=1)
 await groups({action:'share',live:false,lesson:false,profile:true,subjects:false,rank:true,goal:false},'c')
 assert.equal((await groups({action:'block',groupId:open.groupId,memberId:memberD.memberId},'c')).status,200)
 assert.equal((await groups({action:'memberProfile',groupId:open.groupId,memberId:memberD.memberId},'c')).status,403)
 const report=await (await groups({action:'report',groupId:open.groupId,kind:'group',reason:'kabul'},'d')).json()
 assert.equal(report.status,'open')
 assert.equal((await groups({action:'reportList'},'d')).status,403)
 assert.equal((await groups({action:'reportList'},'r')).status,200)
 assert.equal((await groups({action:'transferOffer',groupId:open.groupId,memberId:memberD.memberId},'c')).status,200)
 assert.equal((await groups({action:'transferAccept',groupId:open.groupId},'d')).status,200)
 assert.equal((await groups({action:'leave',groupId:open.groupId},'c')).status,200)
 const room=await (await groups({action:'room',groupId:open.groupId},'d')).json()
 assert.equal(room.me.role,'founder')
 assert.ok(room.meter.rowsRead>=1)
 const server=await fixture(t),seeded=await client(t,{server})
 await seeded.run(`(async()=>{await api('save',await packBytes(JSON.stringify(seed())),0)})()`)
 const clientSide=await client(t,{server})
 await clientSide.authResult()
 clientSide.navigator.onLine=false
 clientSide.run('location.hash="#gruplar";render()')
 await clientSide.run('refreshGroups()')
 assert.match(clientSide.run('main.innerHTML'),/Kişisel çalışman devam eder/)
})

test('İlk kayıt Firebase lookup yönlendirmesini izlemez ve manual kullanır',async t=>{
 const worker=readFileSync(new URL('./_worker.js',import.meta.url),'utf8')
 assert.match(worker,/accounts:'\+action[\s\S]*redirect:'manual'/)
 assert.doesNotMatch(worker,/redirect:'error'/)
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',FIREBASE_WEB_API_KEY:'test-key',ODAK_DATA_KEY_1:'ab'.repeat(32)}
 await rawApiHandler(new Request(host+'/api/health'),env)
 const {jwks,sign}=await signerPromise
 const token=await sign(baseClaims('uid-redirect'))
 const save=await rawApiHandler(cloudRequest({format:'packed-v2',action:'save',revision:0,content:packRaw()},{},token),env,{jwks,firebaseFetch:async(url,init)=>{
  assert.equal(init.redirect,'manual')
  return new Response(null,{status:302,headers:{location:'https://example.test/redirect'}})
 }})
 assert.equal(save.status,503)
 assert.equal((await save.json()).error,'auth_unavailable')
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM study').first().n,0)
})
