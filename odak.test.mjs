import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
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
     const results=db.prepare(sql).all(...args),changes=/^\s*(SELECT|WITH)/i.test(sql)?0:db.prepare('SELECT changes() AS n').get().n
     return {results,meta:{changes,rows_read:results.length,rows_written:changes}}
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
   try{const results=statements.map(s=>s.all());db.exec('COMMIT');return results}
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
 // Both public addresses reach the same room; an unrelated address never does.
 for(const [site,room] of [['https://odak-yks.pages.dev','https://odak-yks.pages.dev'],['https://hubblestudy.com.tr','https://odak-yks.pages.dev'],['https://hubblestudy.com.tr.example','https://hubblestudy.com.tr.example']]){
  const headers={Upgrade:'websocket',Origin:site,'Sec-WebSocket-Protocol':'odak-sync-v1, '+tokenA}
  assert.equal((await apiHandler(new Request(site+'/api/live',{headers}),env,{jwks})).status,101)
  assert.equal(events.at(-1).id,room+':'+accountId)
 }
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
 const node={innerHTML:'<section id="startup">Hubble açılıyor…</section>',classList:{toggle(){}},dataset:{},style:{setProperty(){}},setAttribute(){},removeAttribute(){},addEventListener(){},close(){},showModal(){},focus(){},select(){},scrollIntoView(){},querySelector(selector){return selector==='#startup'&&!node.innerHTML.includes('id="startup"')?null:node},querySelectorAll(){return []}}
 const events={}
 const listen=target=>({...node,addEventListener:(name,fn)=>{(events[target+':'+name]||=[]).push(fn)}})
 const documentNode=listen('document'),windowNode=listen('window')
 documentNode.hidden=false;windowNode.scrollTo=()=>{}
 const insideNode={...node,hidden:true}
 const document={...documentNode,documentElement:node,body:node,readyState:'loading',querySelector:selector=>selector==='#inside'?insideNode:node,querySelectorAll:()=>[]}
 const navigator={userAgent:'Desktop',platform:'Linux',onLine:!offline}
 const context=vm.createContext({indexedDB:fakeIndexedDB(offlineRecords,authKeys),navigator,matchMedia:()=>({matches:false}),isSecureContext:false,crypto,TextEncoder,TextDecoder,atob,btoa,AbortSignal,Response,Blob,CompressionStream,DecompressionStream,fetch,console,
  document,sessionStorage:{get length(){return sessionRecords.size},key(i){return [...sessionRecords.keys()][i]??null},getItem(k){return sessionRecords.get(k)??null},removeItem(k){sessionRecords.delete(k)},setItem(k,v){sessionRecords.set(k,String(v))}},
  window:windowNode,localStorage:{get length(){return storage.size},key(i){return [...storage.keys()][i]??null},removeItem(k){storage.delete(k)},setItem(k,v){if(storageFails)throw Error('quota');storage.set(k,String(v))},getItem(k){return storage.get(k)??null}},confirm:()=>true,
  setInterval(fn,ms){intervals.push({fn,ms})},clearInterval(){},setTimeout,clearTimeout,URL,WebSocket:socketClass,performance,location:{hash:'',href:host+'/'},history:{state:null,pushState(state){this.state=state},replaceState(state){this.state=state}}})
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
 const messages={textContent:'Hubble açılıyor…'},retry={hidden:true,onclick:null,getAttribute(){},setAttribute(){},addEventListener(_event,fn){this.onclick=fn}}
 const panel={isConnected:true,closest:()=>null}
 let timeout,reloads=0
 vm.runInNewContext(readFileSync(new URL('./startup.js',import.meta.url),'utf8'),{
  document:{getElementById:id=>({startup:panel,starting:messages,'retry-start':retry})[id]},
  location:{reload(){reloads++}},setTimeout(fn,ms){assert.equal(ms,12000);timeout=fn}
 })
 assert.equal(messages.textContent,'Hubble açılıyor…')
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
 await assert.rejects(c.run('api("read")'),/Hubble sunucusuna bağlanılamadı/)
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
test('Branş denemesi tam deneme kaydıyla uyumlu kalır, ortalamayı etkilemez',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='SAY';db.tests=[
  {id:'00000000-0000-4000-8000-000000000001',name:'Genel',d:'2026-12-01',type:'TYT',rows:[[30,4],[3,0],[3,0],[3,0],[3,0],[25,0],[4,0],[4,0],[4,0]],weak:'',lang:null},
  {id:'00000000-0000-4000-8000-000000000002',name:'Eski',d:'2026-10-01',type:'TYT',rows:[[20,0],[10,0],[15,0],[8,0]],weak:'',lang:null},
  {id:'00000000-0000-4000-8000-000000000003',name:'Matematik',d:'2026-12-05',type:'TYT',rows:[[0,0],[0,0],[0,0],[0,0],[0,0],[31,4],[0,0],[0,0],[0,0]],part:[5],weak:'',lang:null},
  {id:'00000000-0000-4000-8000-000000000004',name:'Fen',d:'2026-12-06',type:'TYT',rows:[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[6,0],[5,0],[4,0]],part:[6,7,8],weak:'',lang:null}]`)
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run("examSeries('TYT').map(x=>x.list.map(t=>t.name)).join()"),'Eski,Genel')
 assert.equal(c.run("examSeries('Branş').map(x=>x.name+':'+x.max).join()"),'TYT Matematik:40,TYT Fen:20')
 // An installed older version must still accept the record without its new fields.
 assert.equal(c.run('(()=>{const plain=cloneState(db);for(const t of plain.tests)delete t.part;return valid(plain)})()'),true)
 assert.equal(c.run("partChoices().find(x=>x.name==='Fen').key"),c.run("partKey('TYT',[6,7,8])"))
 assert.equal(c.run("new Set(partChoices().map(x=>x.key)).size===partChoices().length"),true)
 c.run("examView.tab='TYT'")
 const page=c.run('tests()')
 assert.match(page,/Ortalama 65,5/);assert.doesNotMatch(page,/aria-label="Matematik, /)
 c.run("showExam(db.tests[3])")
 assert.match(c.run('tests()'),/aria-label="Fen, 6 Aralık, 15 net"/)
})
test('Öğrencinin oluşturduğu deneme türü ayrı izlenir, tür değişse de eski sonuç bozulmaz',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='SAY';const kitId='11111111-1111-4111-8111-111111111111'
  db.examKits={[kitId]:{name:'Sayılar <b>',parts:[[0,15]]}}
  const own=(name,d,right,wrong,parts=[[0,15]])=>({id:crypto.randomUUID(),name,d,type:'TYT',rows:exams.TYT.map(()=>[0,0]),own:{id:kitId,name:'Sayılar <b>',parts,rows:parts.map((_,i)=>i?[0,0]:[right,wrong])},weak:'',lang:null})
  db.tests=[own('İlk','2026-12-01',9,4),{...own('İkinci','2026-12-05',12,0),miss:[{s:0,name:'Olasılık',n:2}]},
   {id:crypto.randomUUID(),name:'Mat','d':'2026-12-02',type:'TYT',rows:exams.TYT.map((_,i)=>i===5?[30,4]:[0,0]),part:[5],weak:'',lang:null}]`)
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run("partChoices().map(x=>x.name).join()"),'Türkçe,Matematik,Sosyal,Fen,Sayılar <b>')
 assert.equal(c.run("examSeries('Branş').map(x=>x.name+':'+x.max+':'+x.list.map(t=>score(t))).join('|')"),'TYT Matematik:40:29|Sayılar <b>:15:8,12')
 assert.equal(c.run("examSeries('TYT').length"),0)
 assert.equal(c.run('lostTotal(db.tests[1])+":"+rowCourses(db.tests[1],0)'),'3:0,2')
 // Older versions ignore both new fields and must still accept the account.
 assert.equal(c.run('valid({...cloneState(db),examKits:undefined,tests:db.tests.map(({own,part,...x})=>x)})'),true)
 c.run('showExam(db.tests[1])')
 let page=c.run('tests()')
 assert.match(page,/Sayılar &lt;b&gt;/);assert.doesNotMatch(page,/Sayılar <b>|NaN|undefined/);assert.match(page,/Olasılık/)
 // Renaming follows every exam; new question counts only shape later exams.
 c.run("db.examKits={[kitId]:{name:'Temel',parts:[[0,20]]}}")
 assert.equal(c.run("examSeries('Branş')[1].name+examSeries('Branş')[1].list.length+partChoices()[4].key===('Temel2'+seriesKey(db.tests[0]))"),true)
 // Exams of a deleted kind stay, and other subjects never share its chart.
 c.run("db.examKits={};db.tests.push(own('Fizikli','2026-12-07',5,0,[[0,15],[24,7]]))")
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run("examSeries('Branş').length"),3)
 page=c.run('tests()');assert.doesNotMatch(page,/NaN|undefined/)
 for(const bad of [{id:'x'},{name:' '},{parts:[]},{parts:[[0,0]]},{parts:[[0,121]]},{parts:[[999,5]]},{parts:[[0,5],[0,5]]},{rows:[[16,0]]},{rows:[]},{rows:[[-1,0]]}])
  assert.equal(c.run('(()=>{const b=cloneState(db);Object.assign(b.tests[0].own,'+JSON.stringify(bad)+');return valid(b)})()'),false,JSON.stringify(bad))
 for(const bad of [[],{x:{name:'A',parts:[[0,5]]}},{'11111111-1111-4111-8111-111111111111':{name:'',parts:[[0,5]]}},{'11111111-1111-4111-8111-111111111111':null}])
  assert.equal(c.run('valid({...db,examKits:'+JSON.stringify(bad)+'})'),false,JSON.stringify(bad))
})
test('Konusu sınırlanan deneme yalnız seçilen konuları sorar',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='SAY';const kid='11111111-1111-4111-8111-111111111111'
  db.examKits={[kid]:{name:'Karma',parts:[[0,15],[24,7]],topics:{0:topicList(0).slice(0,3)}}}
  const mk=(topics,rows=[[9,4],[5,1]])=>({id:crypto.randomUUID(),name:'D',d:'2026-12-01',type:'TYT',rows:exams.TYT.map(()=>[0,0]),weak:'',lang:null,own:{id:kid,name:'Karma',parts:[[0,15],[24,7]],rows,...(topics?{topics}:{})}})
  db.tests=[mk(db.examKits[kid].topics),mk({24:['Optik']}),mk()]`)
 assert.equal(c.run('valid(db)'),true)
 // Limited mathematics no longer brings the geometry topics along.
 assert.equal(c.run('db.tests.map(t=>rowCourses(t,0).join()).join("|")'),'0|0,2|0,2')
 assert.equal(c.run("examSeries('Branş').length"),1)
 assert.equal(c.run("markSingles({...db.tests[1],miss:[{s:0,name:'Olasılık',n:1},{s:24,name:'Optik',n:9}]}).map(m=>m.s+m.name+m.n).join()"),'0Olasılık1,24Optik2')
 assert.equal(c.run('markSingles(mk({24:["Optik"]},[[9,4],[7,0]])).length+markSingles(db.tests[0]).length'),0)
 // Question counts belong to the listed topics and add up to the subject.
 c.run("const counted=(list,topics={0:['A','B']})=>{const t=mk(topics);t.own.counts=list;return valid({...db,tests:[t],examKits:{[kid]:{name:'K',parts:t.own.parts,topics,counts:list}}})}")
 assert.equal(c.run('counted({0:[10,5]})'),true)
 for(const bad of ['{0:[10,4]}','{0:[15]}','{0:[15,0]}','{24:[7]}','{0:15}','[]'])assert.equal(c.run('counted('+bad+')'),false,bad)
 for(const bad of [[],{0:[]},{0:['']},{0:['A','A']},{1:['A']},{0:'A'},{0:[5]}]){
  const text=JSON.stringify(bad)
  assert.equal(c.run('valid({...db,tests:[mk('+text+')]})'),false,text)
  assert.equal(c.run('valid({...db,examKits:{[kid]:{...db.examKits[kid],topics:'+text+'}}})'),false,text)
 }
})
test('İki cihazda ayrı oluşturulan ve silinen deneme türleri birleşir',async t=>{
 const c=await client(t)
 const kits=c.run(`(()=>{const b=seed();b.examKits={a:{name:'A',parts:[[0,5]]},b:{name:'B',parts:[[1,5]]}}
  const l=cloneState(b),r=cloneState(b);l.examKits.c={name:'C',parts:[[0,9]]};delete r.examKits.a;r.examKits.d={name:'D',parts:[[1,9]]}
  return Object.keys(mergeSnapshots(b,l,r).examKits).sort().join()})()`)
 assert.equal(kits,'b,c,d')
})
test('Deneme konuları, branş bölümleri ve hedef netler bozuk veriyi kabul etmez',async t=>{
 const c=await client(t)
 const check=(extra,goals)=>c.run(`(()=>{const b=seed();b.tests=[{id:crypto.randomUUID(),name:'A',d:'2026-12-01',type:'TYT',rows:schema({type:'TYT'}).map(()=>[1,1]),weak:'',lang:null,...${JSON.stringify(extra)}}];${goals===undefined?'':'b.examGoals='+JSON.stringify(goals)};return valid(b)})()`)
 assert.equal(check({part:[1,2],miss:[{s:0,name:'Olasılık',n:2}]},{TYT:95,YDT:80}),true)
 for(const part of [[],[9],[2,1],[1,1],['5'],{},'5'])assert.equal(check({part}),false,JSON.stringify(part))
 for(const miss of [{},[null],[{s:-1,name:'A',n:1}],[{s:0,name:3,n:1}],[{s:0,name:'A',n:0}],[{s:0,name:'A',n:1.5}]])assert.equal(check({miss}),false,JSON.stringify(miss))
 for(const goals of [[],{TYT:0},{TYT:121},{TYT:'95'},{LGS:50}])assert.equal(check({},goals),false,JSON.stringify(goals))
 assert.equal(check({rows:[[1,0],[1,0],[1,0],[1,0]],part:[1]}),false)
})
test('Kaybedilen konular son üç işaretli denemeden toplanır, sonuç düzeltilince azalır',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='SAY';db.tests=[1,2,3,4,5].map(n=>({id:'t'+n,name:'D'+n,d:'2026-11-0'+n,type:'TYT',rows:schema({type:'TYT'}).map(()=>[1,0]),weak:'',lang:null,
  ...(n===4?{}:{miss:[{s:0,name:'Olasılık',n},...(n===1?[{s:1,name:'Ses Bilgisi',n:9}]:[]),...(n===5?[{s:geometryId,name:'Üçgende Alan',n:1}]:[])]})}))`)
 assert.equal(c.run("missTopics(db.tests).rows.map(x=>x.name+':'+x.lost).join()"),'Olasılık:10,Üçgende Alan:1')
 assert.equal(c.run("missTopics(db.tests,[geometryId]).rows.map(x=>x.name).join()"),'Üçgende Alan')
 assert.equal(c.run("trimMiss({type:'TYT',rows:schema({type:'TYT'}).map((_,i)=>i===5?[38,1]:[1,0]),miss:[{s:0,name:'Olasılık',n:1},{s:geometryId,name:'Üçgende Alan',n:3},{s:1,name:'Ses Bilgisi',n:2}]}).map(m=>m.name+':'+m.n).join()"),'Olasılık:1,Üçgende Alan:1,Ses Bilgisi:2')
 // A topic already planned for a later day is shown as planned, others offer the calendar.
 c.run("db.topics=[{id:'r',s:0,name:'olasılık',d:now(),reviewDates:[now()],checks:[false],src:'',bookId:''}];examView.tab='TYT'")
 const page=c.run('tests()')
 assert.match(page,/Planlandı/);assert.match(page,/data-act="exam-review:1"/);assert.doesNotMatch(page,/data-act="exam-review:0"/)
})
test('Denemeler arasında çalışılan süre yalnız ilgili dersleri ve aradaki günleri sayar',async t=>{
 const c=await client(t)
 c.run("db=seed();db.sessions=[['2026-11-01',0],['2026-11-02',0],['2026-11-03',1],['2026-11-05',0],['2026-11-06',0]].map(([d,s],i)=>({id:'s'+i,d,s,ms:3600000}))")
 assert.equal(c.run("studiedBetween({d:'2026-11-01'},{d:'2026-11-05'},[0])/3600000"),2)
 assert.equal(c.run("studiedBetween({d:'2026-11-01'},{d:'2026-11-05'},[0,1])/3600000"),3)
})
test('Deneme adı ve konu adı sayfada kaçışlı yazılır, her deneme türü çizilir',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.tests=Object.keys(exams).flatMap(type=>[1,2].map(n=>({id:crypto.randomUUID(),name:'<img src=x>',d:'2026-11-0'+n,type,rows:schema({type}).map(([,max])=>[0,max]),weak:'<i>',lang:null,miss:[{s:0,name:'<script>',n:1}]})))`)
 assert.equal(c.run('valid(db)'),true)
 for(const tab of ['TYT','AYT','YDT','Branş']){
  c.run('Object.assign(examView,{tab:'+JSON.stringify(tab)+",series:'',pick:'',focus:-1})")
  const page=c.run('tests()')
  assert.doesNotMatch(page,/<img|<script>|NaN|undefined|Infinity/,tab)
 }
 c.run("db.tests=[];examView.tab='TYT'")
 assert.match(c.run('tests()'),/peaks-empty/)
})
test('Deneme sonucu ile konuları birlikte, hedef netler ayrı ayrı birleşir',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b=seed();b.examGoals={TYT:80};b.tests=[{id:'a',name:'Eski',d:'2026-12-01',type:'YDT',rows:[[40,8]],miss:[{s:12,name:'Kelime',n:3}]},{id:'b',name:'B',d:'2026-12-02',type:'YDT',rows:[[40,8]]}]
  const l=cloneState(b),r=cloneState(b)
  l.tests[0].name='Yeni';l.tests[0].rows=[[78,0]];l.tests[0].miss=[{s:12,name:'Kelime',n:2}]
  r.tests[0].rows=[[50,8]];r.tests[0].miss=[{s:12,name:'Paragraf',n:4}]
  l.tests[1].miss=[{s:12,name:'Dil Bilgisi',n:1}]
  l.examGoals.YDT=60;r.examGoals.TYT=95
  return mergeSnapshots(b,l,r)
 })()`)
 const [a,b]=result.tests
 assert.equal(a.name,'Yeni');assert.equal(a.rows[0][0],50);assert.equal(a.miss[0].name,'Paragraf')
 assert.equal(b.miss[0].name,'Dil Bilgisi')
 assert.equal(result.examGoals.TYT,95);assert.equal(result.examGoals.YDT,60)
})
// Real placements of the 2026 YKS: score, rank, OBP, TYT nets and the nets of the second paper.
const placements2026=[
 ['TYT',395.15968,207388,454.69,[28.25,13,13,11.75],[]],['TYT',361.0996,349019,410.81,[25.25,14,9.25,7.25],[]],['TYT',303.49122,804499,334.21,[14.25,11,10,2.75],[]],['TYT',228.84912,1798695,329.03,[6.75,5,1.25,.25],[]],
 ['SAY',449.26552,64407,422.76,[25.75,14,27.25,16.75],[28.75,13,6,11.75]],['SAY',399.86223,117109,463.13,[26,10.75,16.5,20],[16.5,11.75,9.5,9.25]],['SAY',232.54771,660315,332.8,[16.5,4.5,6,.5],[4.5,2,1.5,4.75]],
 ['EA',526.25971,128,483.48,[36.25,18.75,35.25,16.25],[36.5,19.25,10,4.75]],['EA',482.05971,1585,422.22,[27.75,15,36.75,11.5],[35.5,15.5,8.75,4.75]],['EA',390.77939,57495,436,[35,13.75,15.25,-.5],[17.25,15,8.75,4.75]],['EA',233.16704,956274,379.93,[15.5,13,0,1],[0,7,1.5,0]],
 ['SÖZ',418.88162,6846,408.42,[28.5,17.75,-.25,0],[19,9,4.75,8.75,10,7.25,6]],['SÖZ',309.97006,223157,404.76,[17.75,8,0,-.5],[10,3,3.75,4.5,5,4.75,6]],['SÖZ',241.16038,720574,356.2,[3.25,8.5,-.5,0],[8.75,3.25,.75,3,1,1.25,3.5]],
 ['DİL',470.91558,4140,444.05,[30.5,13.75,23.75,15],[70]],['DİL',442.21422,9138,467.74,[32.5,13.75,13,.75],[71.25]],['DİL',274.44216,78725,408.08,[24,9.25,0,.75],[25.25]]
]
test('Puan ve sıralama tahmini gerçek 2026 yerleşmelerini verir',async t=>{
 const c=await client(t)
 for(const [type,points,rank,obp,tyt,own] of placements2026){
  const [mine,place]=c.run(`(()=>{const p=examPoints('${type}',${JSON.stringify(tyt)},${JSON.stringify(own)})+${obp}*.12;return [p,rankAt('${type}',p)]})()`)
  assert.ok(Math.abs(mine-points)<.01,type+' '+points+' yerine '+mine)
  assert.ok(Math.abs(place/rank-1)<.04,type+' '+rank+' yerine '+place)
 }
 // Every table falls steadily and can be read in both directions.
 for(const type of ['TYT','SAY','EA','SÖZ','DİL']){
  assert.equal(c.run(`scoreTypes['${type}'].passed.length===scoreSteps.length&&scoreTypes['${type}'].passed.every((n,i,a)=>!i||n>a[i-1])`),true,type)
  assert.equal(c.run(`Array.from({length:440},(_,i)=>rankAt('${type}',120+i)).every((n,i,a)=>!i||n<=a[i-1])`),true,type)
  for(const rank of [500,20000,90000])assert.ok(Math.abs(c.run(`rankAt('${type}',pointsFor('${type}',${rank}))`)/rank-1)<.01,type+rank)
 }
 assert.equal(c.run("rankAt('SAY',600)"),1);assert.equal(c.run("rankAt('TYT',100)"),2187743)
 // ÖSYM gives no score below half a net, and scores stay between 100 and 500.
 assert.equal(c.run("examPoints('TYT',[.25,20,.25,20])"),null);assert.equal(c.run("examPoints('SAY',[30,10,20,10],[0,.25,0,0])"),null)
 assert.equal(c.run("examPoints('SAY',[40,20,40,20],[40,14,13,13])"),500)
 assert.deepEqual([1234567,130412,20034,1585,128,7].map(n=>c.run(`roundRank(${n})`)),[1250000,130000,20000,1600,130,7])
})
test('OBP diploma notundan da girilir, geçen yıl yerleşenin katkısı yarıya iner',async t=>{
 const c=await client(t)
 const read=x=>c.run(`(()=>{try{return readObp(${JSON.stringify(x)})}catch(e){return e.message}})()`)
 assert.deepEqual(['','87,4','87.45','50','100','437','452,35','500'].map(read),[null,437,437.25,250,500,437,452.35,500])
 for(const bad of ['49','49,99','501','180','abc','-90','1e2','87,4,1'])assert.match(read(bad),/arasında gir/,bad)
 c.run("db=seed();db.obp=400")
 assert.equal(c.run('obpPoints()'),48);assert.equal(c.run('db.placed=true;obpPoints()'),24)
 const check=extra=>c.run(`valid({...seed(),...${JSON.stringify(extra)}})`)
 assert.equal(check({obp:437.25,placed:true}),true);assert.equal(check({obp:null}),true)
 for(const bad of [{obp:249},{obp:501},{obp:'437'},{placed:1}])assert.equal(check(bad),false,JSON.stringify(bad))
 // Settings and the exam page share one field.
 assert.match(c.run('goalFields(db,true)'),/name="obp"[^>]*value="400"/);assert.doesNotMatch(c.run('goalFields(db)'),/name="obp"/)
 assert.equal(c.run("JSON.stringify(readGoals({track:'SAY',program:'',rank:'20.000',obp:'90',placed:'on'}))"),c.run("JSON.stringify({...readGoals({track:'SAY',program:'',rank:'20.000'}),obp:450,placed:true})"))
})
test('Sıralama TYT ile kendi alanının denemesini eşleştirir, eksik olanı söyler',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='SAY';db.obp=450;db.rank=20000
  const tyt=(name,d,n)=>({id:crypto.randomUUID(),name,d,type:'TYT',rows:[[30+n,0],[3,0],[3,0],[3,0],[3,0],[25+n,0],[4,0],[4,0],[4,0]],weak:'',lang:null})
  const ayt=(name,d,n,type='AYT SAY')=>({id:crypto.randomUUID(),name,d,type,rows:schema({type}).map(([,max])=>[Math.min(max,n),0]),weak:'',lang:null})
  db.tests=[tyt('T1','2026-10-01',0),tyt('T2','2026-11-01',2),tyt('T3','2026-12-01',4),ayt('A1','2026-10-04',6),ayt('A2','2026-11-20',9)]
  const at=(i,type='SAY')=>{const x=estimate(type,db.tests[i]);return x.tyt.name+'+'+(x.own?.name||'')}`)
 assert.equal(c.run("[0,1,2,3,4].map(i=>at(i)).join()"),'T1+A1,T2+A2,T3+A2,T1+A1,T3+A2')
 assert.equal(c.run("at(1,'TYT')"),'T2+')
 c.run("examView.tab='TYT'")
 let page=c.run('tests()')
 assert.match(page,/Tahmini sayısal sıralaman/);assert.match(page,/İlk 20\.000 için \d+ net daha/);assert.match(page,/<em class="up"[^>]*>↑ /)
 // Without the other paper the student still sees the TYT ranking and what is missing.
 c.run("db.tests=db.tests.slice(0,3)")
 page=c.run('tests()')
 assert.match(page,/Tahmini TYT sıralaman/);assert.match(page,/Sayısal için AYT denemesi ekle/);assert.doesNotMatch(page,/İlk 20/)
 c.run("db.tests=[ayt('A1','2026-10-04',6)];examView.tab='AYT'")
 assert.match(c.run('tests()'),/TYT denemesi ekle/)
 // The OBP can be entered before the first exam as well.
 c.run("db.tests=[];examView.tab='TYT'")
 assert.match(c.run('tests()'),/data-act="exam-obp"[^>]*>OBP 450/);assert.match(c.run('db.obp=null;tests()'),/OBP’ni ekle/)
 assert.doesNotMatch(c.run("examView.tab='Branş';tests()"),/OBP/)
 c.run("db.tests=[ayt('A1','2026-10-04',6)];examView.tab='AYT'")
 // Without an OBP there is a score but no ranking, and single-subject exams have neither.
 c.run("db.tests.push(tyt('T1','2026-10-01',0));db.obp=null")
 page=c.run('tests()')
 assert.match(page,/OBP’ni ekle/);assert.match(page,/OBP’siz puanın/);assert.doesNotMatch(page,/NaN|undefined|Infinity/)
 c.run("db.obp=450;db.tests=[{...tyt('M','2026-10-01',0),part:[5]}];examView.tab='Branş'")
 assert.doesNotMatch(c.run('tests()'),/Tahmini/)
 // An exam of another field keeps its own ranking, legacy TYT records have one as well.
 assert.equal(c.run("db.tests=[tyt('T1','2026-10-01',0),ayt('E','2026-10-02',9,'AYT EA')];rankType(db.tests[1])+estimate(rankType(db.tests[1]),db.tests[1]).type"),'EAEA')
 assert.equal(c.run("db.track='';const old={id:'o',name:'Eski',d:'2026-09-01',type:'TYT',rows:[[30,4],[12,0],[20,0],[9,0]]};estimate(rankType(old),old).nets[0].join()"),'29,12,20,9')
 assert.equal(c.run("goalLine({type:'TYT',nets:[[40,20,40,20],[]],points:560})"),'')
 c.run("db.track='SAY'")
 assert.equal(c.run("goalLine({type:'SAY',nets:[[40,20,40,20],[40,14,13,13]],points:560})"),'İlk 20.000 hedefinin içindesin')
 assert.equal(c.run("goalLine({type:'SAY',nets:[[40,20,40,20],[40,14,13,12]],points:300})"),'Hedefin ilk 20.000')
})
test('Kaybetme nedenleri doğru, yanlış ve boş sayısıyla sınırlı kalır, panelde süzülür',async t=>{
 const c=await client(t)
 const check=miss=>c.run(`(()=>{const b=seed();b.tests=[{id:crypto.randomUUID(),name:'A',d:'2026-12-01',type:'TYT',rows:schema({type:'TYT'}).map(()=>[1,1]),weak:'',lang:null,miss:${JSON.stringify(miss)}}];return valid(b)})()`)
 assert.equal(check([{s:0,name:'Olasılık',n:4,why:{b:1,h:1,y:1}}]),true);assert.equal(check([{s:0,name:'Olasılık',n:4,why:{}}]),true)
 for(const why of [{b:5},{b:2,h:3},{x:1},{b:0},{b:1.5},[],'b'])assert.equal(check([{s:0,name:'Olasılık',n:4,why}]),false,JSON.stringify(why))
 // Two wrong and one blank answer left: the fourth mark and the extra reasons go.
 assert.equal(c.run("JSON.stringify(trimMiss({type:'TYT',rows:schema({type:'TYT'}).map((_,i)=>i===5?[37,2]:[1,0]),miss:[{s:0,name:'Olasılık',n:2,why:{h:1,y:1}},{s:0,name:'Fonksiyonlar',n:2,why:{h:1,y:1}}]}))"),
  JSON.stringify([{s:0,name:'Olasılık',n:2,why:{h:1,y:1}},{s:0,name:'Fonksiyonlar',n:1,why:{h:1}}]))
 assert.equal(c.run("slipNet({type:'TYT',rows:schema({type:'TYT'}).map((_,i)=>i===5?[30,2]:[1,0]),miss:[{s:0,name:'Olasılık',n:3,why:{h:1}},{s:geometryId,name:'Üçgende Alan',n:4,why:{h:3}}]})"),2.5)
 c.run(`db=seed();db.track='SAY';db.tests=[1,2,3,4].map(n=>({id:crypto.randomUUID(),name:'D'+n,d:'2026-11-0'+n,type:'TYT',rows:schema({type:'TYT'}).map(()=>[1,0]),weak:'',lang:null,
  miss:[{s:0,name:'Olasılık',n:2,why:{h:1}},...(n===1?[{s:1,name:'Ses Bilgisi',n:1}]:[{s:0,name:'Fonksiyonlar',n:1,why:{y:1}}])]}));examView.tab='TYT'`)
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run("(x=>[x.count,...Object.values(x.counts),x.rows.map(r=>r.name+r.lost),x.closed.map(r=>r.name)].join())(missTopics(db.tests))"),'3,0,3,3,Olasılık6,Fonksiyonlar3,Ses Bilgisi')
 assert.equal(c.run("missTopics(db.tests,null,'y').rows.map(r=>r.name+r.lost).join()"),'Fonksiyonlar3')
 let page=c.run('tests()')
 assert.match(page,/Artık kaybetmediğin 1 konu/)
 page=c.run("examView.why='b';tests()")
 assert.match(page,/Bu nedenle kaybettiğin soru yok/);assert.match(page,/data-act="exam-why:h"/)
 page=c.run("examView.why='h';tests()")
 assert.match(page,/Olasılık/);assert.doesNotMatch(page,/Fonksiyonlar|Artık kaybetmediğin/)
})
test('Saatli deneme kronometrede yaşar: ders değişir, duraklar, süre derslere bölünür',async t=>{
 const c=await client(t)
 c.run(`save=()=>{};render=()=>{};redrawExams=()=>{};let clock=new Date(2026,11,23,12).getTime();Date.now=()=>clock;const wait=min=>{clock+=min*60000}
  db=seed();db.track='SAY';db.timer={s:1,start:clock,parts:[],exam:{type:'TYT',min:165}};page='denemeler';examView.away=false`)
 const block=name=>c.run(`clockBlocks(db.timer.exam).find(b=>b.name==='${name}').s`)
 c.run('wait(40)');c.run(`clockTo(${block('Sosyal')})`);c.run('wait(16)');c.run(`clockTo(${block('Matematik')})`);c.run('wait(60)')
 c.run('pause();wait(5)');c.run(`clockTo(${block('Fen')})`)
 assert.equal(c.run('db.timer.start'),0) // Choosing a subject does not resume a paused exam.
 c.run('db.timer.start=Date.now();wait(20)')
 assert.equal(c.run('clockLaps(db.timer).map(([s,ms])=>subjects[s]+ms/60000).join()'),c.run("[[1,40],[20,16],[0,60],[24,20]].map(([s,n])=>subjects[s]+n).join()"))
 // One uninterrupted stretch per pause, and every course with its share of the questions.
 const [row]=c.run('capture()')
 assert.equal(row.spans.length,2);assert.equal(row.ms,136*60000)
 const share=s=>row.subjects.find(x=>x.s===s)?.ms/60000
 assert.deepEqual([1,20,21,22,23,0].map(share),[40,4,4,4,4,60]);assert.equal(share(24)+share(25)+share(26),20);assert.equal(share(24),7)
 let page=c.run('tests()')
 assert.match(page,/class="solve"/);assert.match(page,/TYT denemesi/);assert.doesNotMatch(page,/<h1>Denemeler|NaN|undefined/)
 page=c.run('examView.away=true;tests()')
 assert.match(page,/data-act="exam-clock"/);assert.doesNotMatch(page,/data-act="exam-solve"/);assert.match(page,/<h1>Denemeler/)
 page=c.run('home()');assert.match(page,/Denemeye dön/);assert.match(page,/data-act="finish"/);assert.doesNotMatch(page,/data-act="start"/)
 // A forgotten clock loses its end; the study time is saved before the result.
 const solved=c.run('pause();keepExam(timerIdentity(db.timer),120*60000)')
 assert.equal(solved.d,'2026-12-23');assert.equal(solved.min,undefined)
 assert.equal(JSON.stringify(solved.spent),JSON.stringify({0:3600000,1:2400000,20:960000,24:240000}))
 assert.equal(c.run('active()')||0,0);assert.equal(c.run('db.timer.exam'),undefined)
 const session=c.run('db.sessions[0]')
 assert.equal(c.run('db.sessions.length'),1);assert.equal(session.ms,120*60000);assert.equal(session.exam,'TYT denemesi');assert.equal(session.s,0)
 assert.equal(session.subjects.reduce((n,x)=>n+x.ms,0),session.ms)
 assert.equal(c.run('valid(db)'),true)
 assert.match(c.run('timeline(db.sessions)'),/<b>TYT denemesi<\/b>/)
 assert.match(c.run('tests()'),/Sonucunu gir/)
 // Groups know the exam as general work, also when its session is deleted.
 const credits=()=>JSON.parse(c.storage.get('odak.groupCredits.'+c.run('workspaceUid')))
 assert.equal(credits()[0].lesson,19)
 c.run('removeGroupCredit(db.sessions[0])');assert.equal(credits().at(-1).lesson,19);assert.equal(credits().at(-1).remove,true)
 // The hours of the exam itself are not counted as the study before it.
 c.run("db.sessions.push({id:'s',d:'2026-12-22',s:0,ms:1800000});db.tests=[{d:'2026-12-20',rows:[]},{d:'2026-12-23',spent:db.examsSolved[0].spent,rows:[]}]")
 assert.equal(c.run('studiedBetween(db.tests[0],db.tests[1],[0,2])'),1800000)
})
test('Bozuk deneme saati sıradan oturum sayılır, bekleyen sonuçlar doğrulanır ve kaçışlı yazılır',async t=>{
 const c=await client(t)
 c.run("save=()=>{};render=()=>{};db=seed();db.timer={s:0,start:Date.now()-60000,parts:[]}")
 for(const exam of [{type:'LGS',min:9},{type:'TYT',part:[],min:9},{type:'TYT',own:{},min:9},{type:'YDT',min:9},{type:'TYT',own:{id:'x',name:'A',parts:[[0,5]]}},'TYT',[],null]){
  assert.equal(c.run(`db.timer.exam=${JSON.stringify(exam)};clockExam()`),null,JSON.stringify(exam))
  assert.equal(c.run('capture()[0].subjects.length'),1)
 }
 const own=`{id:'11111111-1111-4111-8111-111111111111',name:'<img src=x>',parts:[[0,12],[24,8]]}`
 c.run(`page='denemeler';examView.away=false;db.timer.exam={type:'TYT',min:30,own:${own}}`)
 assert.doesNotMatch(c.run('tests()+home()'),/<img/)
 c.run(`db.timer=zero();const waiting={id:'22222222-2222-4222-8222-222222222222',d:'2026-12-01',type:'TYT',own:${own},spent:{0:600000,24:300000}};db.examsSolved=[waiting]`)
 assert.equal(c.run('valid(db)'),true);assert.match(c.run('tests()'),/&lt;img src=x&gt; denemesi/);assert.doesNotMatch(c.run('tests()'),/<img/)
 for(const bad of [{id:'x'},{d:'2026-13-01'},{type:'LGS'},{spent:undefined},{spent:{0:-1}},{spent:{999:5}},{own:{}}])
  assert.equal(c.run(`valid({...db,examsSolved:[{...waiting,...(${JSON.stringify(bad).replace('{}',bad.spent===undefined&&'spent' in bad?'{spent:undefined}':'{}')})}]})`),false,JSON.stringify(bad))
 assert.equal(c.run('valid({...db,examsSolved:[waiting,waiting]})'),false);assert.equal(c.run('valid({...db,examsSolved:{}})'),false)
})
test('OBP, bekleyen denemeler ve çözüm süreleri iki cihazda birleşir',async t=>{
 const c=await client(t)
 const result=c.run(`(()=>{
  const b=seed();b.examsSolved=[{id:'a',spent:{}},{id:'b',spent:{}}];b.tests=[{id:'t',name:'Eski',rows:[[1,0]],spent:{1:60000}}]
  const l=cloneState(b),r=cloneState(b)
  // The result of one waiting exam is entered here, another exam is solved there.
  l.examsSolved=[b.examsSolved[1]];l.tests.push({id:'a',name:'A',rows:[[2,0]],spent:{1:5}});l.obp=450
  r.examsSolved.push({id:'c',spent:{}});r.tests[0].name='Yeni';r.placed=true
  return mergeSnapshots(b,l,r)
 })()`)
 assert.equal(result.examsSolved.map(x=>x.id).join(),'b,c');assert.equal(result.tests.map(x=>x.id).join(),'t,a')
 assert.equal(result.tests[0].name,'Yeni');assert.equal(result.tests[0].spent[1],60000)
 assert.equal(result.obp,450);assert.equal(result.placed,true)
 // The exam travels with the running timer.
 assert.equal(c.run("(()=>{const b=seed(),l=cloneState(b);l.timer={s:1,start:5,parts:[],exam:{type:'TYT',min:165}};return mergeSnapshots(b,l,b).timer.exam.type})()"),'TYT')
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
 assert.doesNotMatch(c.run('groupsPage()'),/Profil/)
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
test('Planlayıcı telefonda haftayla açılır, ay istenince görünür',async t=>{
 const c=await client(t)
 c.run('db=seed();render=()=>{};planDate="2026-12-31";matchMedia=()=>({matches:true})')
 const week=c.run('planner()')
 assert.match(week,/planner-days one-week/)
 assert.match(week,/aria-expanded="false"/)
 assert.match(week,/aria-label="Sonraki hafta"/)
 // The week that crosses into January is complete.
 assert.deepEqual([...week.matchAll(/in-week [^"]*" data-act="plan-day:([\d-]+)/g)].map(x=>x[1]),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'])
 c.run('act("plan-shift","1")')
 assert.equal(c.run('planDate'),'2027-01-07')
 c.run('act("plan-month")')
 assert.doesNotMatch(c.run('planner()'),/one-week/)
 c.run('act("plan-shift","1")')
 assert.equal(c.run('planDate'),'2027-02-01')
 c.run('planDate="";planMonth=false')
 assert.doesNotMatch(c.run('planner()'),/Bugüne dön/)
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
 assert.match(p.gate.innerHTML,/Hubble hep yanında\./)
 assert.match(p.gate.innerHTML,/Android/)
 // The own device is chosen already, the other one stays a tap away.
 assert.match(p.gate.innerHTML,/id="installIos" class="primary" aria-pressed="true"/)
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
// Give every id in the sign-in markup its own node, renewed when the markup changes.
function gateNodes(c){
 const gate=c.run('gate'),original=c.document.querySelector
 let markup='',nodes=new Map()
 const select=selector=>{
  if(selector==='#gate')return gate
  if(!/^#[A-Za-z]+$/.test(selector))return original(selector)
  if(gate.innerHTML!==markup){markup=gate.innerHTML;nodes=new Map()}
  const tag=markup.match(new RegExp('<[^>]+id="'+selector.slice(1)+'"[^>]*>'))?.[0]
  if(!tag)return null
  if(!nodes.has(selector))nodes.set(selector,{checked:/ checked/.test(tag),elements:{email:{value:''},nickname:{value:''}}})
  return nodes.get(selector)
 }
 c.document.querySelector=select
 return {gate,select}
}
test('Tanıtım yalnız tarayıcıdaki ilk giriş ekranında görünür; formda ve yüklü uygulamada yoktur',async t=>{
 const c=await client(t,{uid:null}),gate=c.run('gate')
 await c.authResult(null)
 assert.match(gate.innerHTML,/<h1>YKS çalışmanı tek yerden yönet\.<\/h1>/)
 assert.match(gate.innerHTML,/<h2>Giriş yap veya kayıt ol<\/h2>/)
 assert.match(gate.innerHTML,/id="googleBtn"/)
 for(const path of ['net-hesaplama','yks-sayac','yks-konulari','yks-kronometre'])assert.ok(gate.innerHTML.includes('href="/'+path+'"'))
 assert.doesNotMatch(gate.innerHTML,/undefined|NaN/)
 const {pages}=await import('./pages.mjs')
 assert.equal(c.run('introTopics()'),+pages.find(page=>page.path==='yks-konulari').tool.match(/\/ (\d+) konu/)[1])
 c.run("authScreen('signin','','',{emailForm:true})")
 assert.doesNotMatch(gate.innerHTML,/class="intro"/)
 assert.match(gate.innerHTML,/<h1>E-posta ile devam et<\/h1>/)
 c.navigator.standalone=true
 c.run("authScreen()")
 assert.doesNotMatch(gate.innerHTML,/class="intro"/)
 assert.match(gate.innerHTML,/<h1>Giriş yap veya kayıt ol<\/h1>/)
})
test('Telefonda kurulum rehberi tanıtımı kapatmaz; giriş yöntemi seçilince bir kez açılır',async t=>{
 const c=await client(t,{uid:null})
 c.navigator.userAgent='Android'
 const {gate,select}=gateNodes(c)
 await c.authResult(null)
 assert.match(gate.innerHTML,/class="intro"/)
 select('#emailBtn').onclick()
 assert.match(gate.innerHTML,/id="installTitle"/)
 c.run('installContinue()')
 assert.match(gate.innerHTML,/id="entry"/)
 c.run('authScreen()')
 select('#emailBtn').onclick()
 assert.match(gate.innerHTML,/id="entry"/)
})
test('Giriş yöntemleri ayrı düğmelerdir; e-posta formu seçilince açılır ve oturum tercihi korunur',async t=>{
 const c=await client(t,{uid:null,storage:new Map([['odak-install-dismissed','1']])})
 c.navigator.userAgent='Android'
 const {gate,select}=gateNodes(c)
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
 // Safari tabs and preview addresses use the same path; other sites never do.
 c.navigator.standalone=false
 for(const [address,expected] of [['https://hubblestudy.com.tr/',true],['https://hubblestudy.com.tr.example/',false],['https://odak-yks.pages.dev/',true],['https://dal.odak-yks.pages.dev/',true],['https://baska-odak-yks.pages.dev/',false],['https://odak-yks.pages.dev.example/',false]]){
  c.run('location.href='+JSON.stringify(address))
  assert.equal(c.run('iosGoogleRedirect()'),expected,address)
 }
 c.run("location.href='https://odak-yks.pages.dev/'")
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

test('Konu kataloğu gereksiz bölünmez, eski adlar yeni konuyla eşleşir ve ders kimlikleri değişmez',async t=>{
 const c=await client(t)
 assert.equal(c.run('subjects[0]'),'TYT Matematik')
 assert.equal(c.run('subjects[2]'),'TYT/AYT Geometri')
 assert.equal(c.run('subjects[27]'),'TYT/AYT Geometri')
 for(const [s,names] of [[0,['Temel Kavramlar','Permütasyon ve Kombinasyon','Faktöriyel','Kesir Problemleri']],[1,['Zamirler','Zarflar','Ek Fiil']],[2,['Yamuk','Dik Üçgen','Paralelkenar','Kare']],[3,['Permütasyon ve Kombinasyon','Limit ve Süreklilik','Türev','İntegral']],[29,['Organik Bileşikler']]]){
  const list=c.run('topicList('+s+')')
  for(const name of names)assert.ok(list.includes(name),name)
  assert.equal(new Set(list).size,list.length)
 }
 assert.equal(c.run('topicMatches("Birinci Dereceden Eşitsizlikler","basit esitsizlik")'),true)
 // Retired names stay searchable, never return to the lists, and lead to a listed topic.
 const lists=c.run('subjects.flatMap((_,s)=>topicList(s))')
 for(const [old,name] of Object.entries(c.run('joinedTopics'))){
  assert.ok(lists.includes(name)&&!lists.includes(old),old)
  assert.equal(c.run('topicMatches('+JSON.stringify(name)+','+JSON.stringify(old)+')'),true,old)
 }
 // The exam form takes its subject names from the same list as every other screen.
 assert.equal(c.run("Object.values(exams).flat().filter(r=>r[2]!==12).every(r=>r[0]===courseName(r[2]))"),true)
 c.run(`db=seed();db.topics=[{id:id(),s:3,name:'Belirli İntegral',d:now(),reviewDates:[add(now(),2)],checks:[false]}]`)
 assert.equal(c.run("nextReview(3,'İntegral')?.d===add(now(),2)"),true)
 assert.equal(c.run("missTopics([{id:'a',miss:[{s:3,name:'Belirli İntegral',n:2},{s:3,name:'Belirsiz İntegral',n:1},{s:3,name:'İntegral',n:1}]}]).rows.map(x=>x.name+x.lost+x.by.get('a')).join()"),'İntegral44')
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
 assert.ok(result.includes('Temel Kavramlar'))
 assert.ok(result.includes('Asal Sayılar ve Asal Çarpanlar'))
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
 c.run('Date.now=()=>new Date(2026,11,23,12).getTime()') // Keep this single-day fixture clear of the 06:00 boundary.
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
test('Unutulan süre kaydedilirken sondan kısalır, kaydetmeden silinen süre iz bırakmaz',async t=>{
 const c=await client(t)
 c.run(`db=seed();render=()=>{};save=()=>{};var morning=date(now()).setHours(9,0,0,0)
 db.timer={s:19,start:0,parts:[[morning,morning+3600000,19],[morning+7200000,morning+7200000+10800000,19]]}
 var full=JSON.stringify(db.timer);finishTimer()`)
 const html=c.run('dlg.innerHTML')
 assert.match(html,/id="finishTime">04:00:00/)
 assert.match(html,/Süreyi kısalt/);assert.match(html,/Kaydetmeden sil/)
 // The timer keeps its full time until a course is chosen.
 assert.equal(c.run('JSON.stringify(db.timer)'),c.run('full'))
 assert.equal(c.run('JSON.stringify(firstPart(db.timer.parts,5400000).map(([a,b])=>[a-morning,b-morning]))'),'[[0,3600000],[7200000,9000000]]')
 assert.equal(c.run('recordTimer(timerIdentity(db.timer),1,5400000)'),true)
 assert.equal(c.run('sum(db.sessions.map(r=>r.ms))'),5400000)
 assert.equal(c.run('active()')||0,0)
 // Discarding asks first and leaves neither a session nor a timer.
 c.run(`db.sessions=[];db.timer=JSON.parse(full);finishTimer();var ask;modal=(heading,html,submit)=>{ask=[heading,html,submit]};$('#finishDrop').onclick()`)
 assert.match(c.run('ask[1]'),/04:00:00 kaydedilmeden silinecek/)
 assert.equal(c.run('active()>0'),true)
 assert.equal(c.run('ask[2]()'),'Süre silindi')
 assert.deepEqual([c.run('active()')||0,c.run('db.sessions.length')],[0,0])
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
 bindDate=bindDuration=()=>{};sourceWire=()=>{}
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
 assert.match(c.run('bindDate=()=>()=>{};moveTask(db.tasks[0].id);dlg.innerHTML'),/move-task-date.*name="d"/s)
})
test('Ayrıntıdaki Tamamla kalan testleri ve kaynağı tek işlemde tamamlar',async t=>{
 const c=await client(t)
 c.run(`db=seed();const b=id(),l=id(),taskKey=id()
 db.books=[{id:b,s:0,name:'Kitap',unit:'test',n:1,total:6,outline:[{id:l,name:'Temel',chapter:'',n:1,total:6,marks:[1]}]}]
 db.tasks=[{id:taskKey,s:0,src:'Kitap',name:'Kitap',bookId:b,d:now(),min:0,done:false,repeat:'day',picks:[{lineId:l,marks:[1,2,4]}]}]
 setTaskTest(db.tasks[0],0,2);openTask(taskKey)`)
 assert.match(c.run('dlg.innerHTML'),/data-act="close" class="soft task-close" >Kapat/)
 assert.match(c.run('dlg.innerHTML'),/data-act="task-toggle:[^"]+" class="primary task-complete"/)
 assert.equal(c.run('completeTaskTests(db.tasks[0])'),true)
 assert.equal(c.run('db.tasks[0].done'),true)
 assert.equal(c.run('db.books[0].outline[0].marks.join()'),'1,2,4')
 assert.equal(c.run('db.books[0].outline[0].taskMarks.join()'),'2,4')
 assert.equal(c.run('db.tasks.length'),2)
 assert.equal(c.run('taskProgress(db.tasks[1]).count'),0)
 assert.equal(c.run('completeTaskTests(db.tasks[0])'),false)
 c.run('openTask(taskKey)')
 assert.match(c.run('dlg.innerHTML'),/task-close" >Kapat/)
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
 // A card without content does not stand in the way.
 assert.doesNotMatch(html,/<h2>Tekrarlar/)
 c.run("db.topics=[{id:id(),s:0,name:'Türev',reviewDates:[now()],checks:[false]}]")
 const full=c.run('planner()')
 assert.ok(full.indexOf('Bu gün için görev yok.')<full.indexOf('<h2>Tekrarlar'))
 assert.doesNotMatch(c.run('db.tasks=[];planner()'),/<h2>Rutinler/)
 c.run('db.topics=[];db.tasks=[r,weekly]')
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
 assert.match(html,/TYT Matematik<\/b><span class="task-part"><i> · <\/i>Denklem çöz/)
 assert.equal((html.match(/<\/i>Paragraf<\/span>/g)||[]).length,1)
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

test('İstatistik geçen dönemin aynı günleriyle karşılaştırır, eski oturumları katlar',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='EA';Date.now=()=>new Date(2026,11,24,20).getTime()
 const add1=(d,s,min)=>db.sessions.push({id:id(),d,s,ms:min*60000})
 for(const [d,min] of [['2026-12-21',90],['2026-12-24',60],['2026-12-14',30],['2026-12-17',45],['2026-12-19',500]])add1(d,0,min)
 add1('2026-12-22',3,40);add1('2026-12-22',19,20)`)
 const html=c.run("period=0;anchor='';selectedDay='';stats()")
 // Saturday of last week lies after today, so it stays out of the comparison.
 assert.match(html,/<strong>3 sa 30 dk<\/strong><small><b class="up">\+2 sa 15 dk<\/b> geçen haftanın aynı günlerine göre/)
 assert.match(html,/exam-shares/)
 assert.match(html,/<span>TYT <b>2 sa 30 dk<\/b><\/span><span>AYT <b>40 dk<\/b><\/span><span>Diğer <b>20 dk<\/b>/)
 assert.doesNotMatch(html,/more-sessions/)
 const past=c.run("anchor='2026-12-14';stats()")
 assert.doesNotMatch(past,/göre<\/small>/)
 c.run("anchor='';for(let i=0;i<9;i++)add1('2026-12-'+(21+i%3),0,10)")
 const long=c.run('stats()'),[open,folded]=long.split('<details class="more-sessions">')
 assert.match(folded,/Önceki oturumlar \(\d+\)/)
 assert.equal((long.match(/class="session-row"/g)||[]).length,13)
 // A day is never torn apart: the fold begins with a new day.
 const days=text=>new Set([...text.matchAll(/<small>(\d+ Ara[^·]*) ·/g)].map(x=>x[1]))
 for(const d of days(folded))assert.equal(days(open).has(d),false)
 // A member's page has no comparison and no exam split.
 assert.doesNotMatch(c.run("studyStats({data:dailyData(),sessions:db.sessions,period:0,anchor:'',selected:'',own:false})"),/göre<\/small>|exam-shares/)
})
test('Bitirilen konular katlanır, açılan konu yerinde kalır',async t=>{
 const c=await client(t)
 const draw=()=>c.run("tidy([1,2,3,4],'k',x=>x<3&&!openedParts.has(x),x=>'<p>'+x+'</p>','konu')")
 assert.match(draw(),/^<p>3<\/p><p>4<\/p><details class="done-parts" data-part="d-k"><summary>.*2 konu bitti<\/span><\/summary><p>1<\/p><p>2<\/p><\/details>$/s)
 c.run('openedParts.set(2,true)')
 assert.equal(draw(),'<p>1</p><p>2</p><p>3</p><p>4</p>')
})
test('Geri bildirim giriş yapmış hesaba bağlı kaydolur, günde beş kez sınırlanır ve hesapla silinir',async t=>{
 const {env,jwks,sign}=await fixture(t)
 const tokenA=await sign(baseClaims('uid-student-a')),tokenB=await sign(baseClaims('uid-student-b'))
 const send=(text,{token=tokenA,origin=null,place='kaynaklar'}={})=>apiHandler(new Request(host+'/api/feedback',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json',...(origin?{origin}:{})},body:JSON.stringify({text,place})}),env,{jwks})
 assert.equal((await send('  ')).status,400)
 assert.equal((await send('x'.repeat(1001))).status,400)
 assert.equal((await send('Kaynak sayfası güzel',{origin:'https://evil.example'})).status,403)
 assert.equal((await send('Kaynak sayfası güzel',{token:'bad.token.here'})).status,401)
 for(let i=0;i<5;i++)assert.equal((await send('Geri bildirim '+i)).status,200)
 assert.equal((await send('Altıncı')).status,429)
 assert.equal((await send('Başka hesap',{token:tokenB})).status,200)
 const all=env.DB.prepare('SELECT account_id,place,body FROM feedback ORDER BY body').all(),rows=Array.isArray(all)?all:all.results
 assert.equal(rows.length,6)
 assert.equal(rows.some(row=>row.account_id===accountOf('uid-student-a')),true)
 assert.equal(rows.some(row=>/uid-student/.test(row.account_id)),false)
 assert.equal(rows[0].place,'kaynaklar')
 // Deleting the account removes its feedback as well; the other account keeps its own.
 const removed=await apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{Authorization:'Bearer '+tokenA,'content-type':'application/json','x-odak-format':'packed-v2'},body:JSON.stringify({action:'remove',revision:0,format:'packed-v2'})}),env,{jwks,firebaseFetch:fakeFirebase(env.DB)})
 assert.equal(removed.status,200)
 const left=env.DB.prepare('SELECT account_id FROM feedback').all(),remaining=Array.isArray(left)?left:left.results
 assert.equal(remaining.length,1)
 assert.equal(remaining[0].account_id===accountOf('uid-student-b'),true)
})
test('Gruplar gökyüzü seçilen gezegenin renkleriyle gelir, dört saat de her gezegende vardır',()=>{
 const css=readFileSync(new URL('./groups.css',import.meta.url),'utf8')
 for(const planet of ['mars','neptune'])for(const hour of ['night','morning','day','evening'])assert.match(css,new RegExp(':root\\[data-planet='+planet+'\\] \\[data-sky='+hour+'\\]\\{--sky-top:#'))
})
test('Kaynağın içeriği bütün bölüm ve konular kapalı açılır, açılanlar yerinde kalır',async t=>{
 const c=await client(t)
 c.run("db=seed();db.books=[{id:'k',name:'Kitap',unit:'test',s:0,n:0,total:6,outline:[{id:'a',name:'Üslü',chapter:'Sayılar',n:0,total:2},{id:'b',name:'Köklü',chapter:'Sayılar',n:0,total:2},{id:'c',name:'Kümeler',chapter:'',n:0,total:2}]}]")
 const parts=[...c.run('bookCard(db.books[0])').matchAll(/<details([^>]*)>/g)].map(x=>x[1])
 assert.equal(parts.length,5)
 for(const part of parts)assert.doesNotMatch(part,/\bopen(?!-|")/)
 // A redraw keeps what the student opened and nothing else.
 c.run("var rows=['k','c-a','a','b'].map(part=>({dataset:{part},open:part==='b',querySelector:()=>null}));main.querySelectorAll=()=>rows;restoreParts(new Map([['k',0],['c-a',0]]))")
 assert.equal(c.run("rows.map(x=>+x.open).join('')"),'1100')
})
test('Yalnız HTML kabuğu dönüştürmeye kapalıdır, betik ve stil sıkıştırılabilir',()=>{
 const rules=readFileSync(new URL('./_headers',import.meta.url),'utf8').split(/\n\s*\n/).map(block=>block.trim().split('\n').map(line=>line.trim()))
 const closed=rules.filter(block=>block.some(line=>/no-transform/.test(line))).map(block=>block[0])
 assert.deepEqual(closed,['/','/odak-shell.bin'])
})

test('Günlük hedef düzenlemesi saat-dakika seçicisini açar',async t=>{
 const c=await client(t)
 c.run('db=seed();db.goal=150')
 assert.match(c.run('home()'),/data-act="goals"/)
 c.run('var wheelLimit;bindWheels=(box,change,limit)=>(wheelLimit=limit,{set(){},read(){}});dlg.querySelector("form").elements={goal:{value:"150"}}')
 c.run('openDailyGoal()')
 const html=c.run('dlg.innerHTML')
 assert.match(html,/role="spinbutton"/)
 assert.match(html,/name="goal" value="150"/)
 // Bugün is the one place for the daily goal after the first setup.
 assert.doesNotMatch(c.run('goalFields(db,true)'),/name="goal"/)
 assert.match(c.run('goalFields(db)'),/name="goal" value="150"/)
 assert.doesNotMatch(html,/goalOrb|goal-orb|Alanım|Hedef sıralama|Hedef bölüm/)
})

test('Saat 06.00’yı aşan oturumda seçilen ders her iki güne de yazılır',async t=>{
 const c=await client(t)
 c.run(`db=seed();const morning=date(now()).setHours(6,0,0,0);db.timer.parts=[[morning-60000,morning+120000,19]]
 recordTimer(timerIdentity(db.timer),0)`)
 assert.equal(c.run('db.sessions.length'),2)
 assert.equal(c.run('db.sessions.every(x=>x.s===0)'),true)
 assert.equal(c.run('sum(db.sessions.map(x=>x.ms))'),180000)
})

// Groups: the real server code and the real room object, each on an in-memory database.
const roomSource=readFileSync(new URL('./groups/worker.mjs',import.meta.url),'utf8').replace("import { DurableObject } from 'cloudflare:workers'",'class DurableObject{}').replace('new Response(null,{status:101,','({status:101,')
const {GroupRoom,default:roomWorker}=await import('data:text/javascript;base64,'+Buffer.from(roomSource).toString('base64'))
class RoomSocket{
 sent=[];open=true
 send(text){if(!this.open)throw Error('closed');this.sent.push(JSON.parse(text))}
 close(code){if(this.open)this.code=code;this.open=false}
 serializeAttachment(value){this.attachment=structuredClone(value)}
 deserializeAttachment(){return this.attachment}
}
globalThis.WebSocketPair=class{constructor(){this[0]=this[1]=new RoomSocket()}}
function roomContext(){
 const db=new DatabaseSync(':memory:'),sockets=[]
 return {
  acceptWebSocket:(socket,tags)=>sockets.push({socket,tags}),
  getWebSockets:tag=>sockets.filter(row=>row.socket.open&&(!tag||row.tags.includes(tag))).map(row=>row.socket),
  storage:{sql:{exec:(sql,...binds)=>db.prepare(sql).all(...binds)},async deleteAll(){db.exec('DELETE FROM live;DELETE FROM board')}}
 }
}
const hour=3600000,noDays=[0,0,0,0,0,0,0],accountOf=uid=>createHash('sha256').update('firebase:'+uid).digest('hex')
async function groupWorld(t){
 const DB=localDB(':memory:'),log=[],rooms=new Map()
 t.after(()=>DB.close())
 // A storage epoch in the past lets a test choose its own date.
 DB.prepare('CREATE TABLE odak_storage_meta (epoch TEXT PRIMARY KEY, reset_at INTEGER NOT NULL) WITHOUT ROWID').run()
 DB.prepare("INSERT INTO odak_storage_meta VALUES('packed-v2',1)").run()
 const {jwks,sign}=await signerPromise,token=uid=>sign(baseClaims(uid))
 const roomOf=id=>{
  if(!rooms.has(id)){const ctx=roomContext();rooms.set(id,{ctx,object:new GroupRoom(ctx,{}),calls:[]})}
  return rooms.get(id)
 }
 const env={DB:{...DB,prepare(sql){log.push(sql);return DB.prepare(sql)}},FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_KEY_1:'ab'.repeat(32),
  GROUPS:{idFromName:id=>id,get:id=>({async fetch(url,init){const {object,calls}=roomOf(id);calls.push(new URL(url).pathname);return object.fetch(new Request(url,init))}})}}
 const call=async(uid,action,payload={})=>{
  const response=await apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+await token(uid),'content-type':'application/json'},body:JSON.stringify({action,...payload})}),env,{jwks})
  return {...await response.json(),http:response.status}
 }
 return {DB,env,jwks,log,token,call,roomOf,
  async group(uid,fields={}){
   const groupId=crypto.randomUUID()
   assert.equal((await call(uid,'create',{groupId,name:'Grup',nickname:uid,access:'open',...fields})).http,200)
   return groupId
  },
  async join(groupId,...uids){for(const uid of uids)assert.equal((await call(uid,'join',{groupId,nickname:uid})).status,'member')},
  async member(groupId,nickname,viewer=nickname){return (await call(viewer,'get',{groupId,limit:500})).members.find(row=>row.nickname===nickname)},
  credit:async(uid,parts,extra={})=>(await call(uid,'timer',{status:'idle',elapsed:0,now:Date.now(),credit:{lesson:4,parts},...extra})).credit,
  async screen(uid,groupId,origin=host){
   const response=await apiHandler(new Request(host+'/api/groups/live?group='+groupId,{headers:{Upgrade:'websocket',Origin:origin,'Sec-WebSocket-Protocol':'odak-groups-v1, '+(uid&&await token(uid)||'bad-token')}}),env,{jwks})
   return {status:response.status,socket:response.webSocket}
  }}
}

test('Grup sunucusu kimlik ister, hesap bilgisi sızdırmaz ve şemayı bir kez kurar',async t=>{
 const w=await groupWorld(t),groupId=await w.group('uid-ada',{nickname:'Ada'})
 assert.equal((await w.call('uid-efe','join',{groupId,nickname:'Efe'})).status,'member')
 const auth={Authorization:'Bearer '+await w.token('uid-ada')}
 const post=(headers,body='{"action":"list"}',env=w.env)=>apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{'content-type':'application/json',...headers},body}),env,{jwks:w.jwks})
 assert.equal((await post({})).status,403)
 assert.equal((await post({Authorization:'Bearer bad-token'})).status,401)
 const {sign}=await signerPromise
 assert.equal((await post({Authorization:'Bearer '+await sign(baseClaims('uid-ada',{email_verified:false}))})).status,403)
 assert.equal((await post({...auth,origin:'https://elsewhere.test'})).status,403)
 assert.equal((await post({...auth,'sec-fetch-site':'cross-site'})).status,403)
 for(const body of ['{','{"action":"constructor"}','{"action":"chat"}'])assert.equal((await post(auth,body)).status,400)
 assert.equal((await post(auth,JSON.stringify({action:'list',x:'x'.repeat(41000)}))).status,413)
 const {memberId}=await w.member(groupId,'Efe','uid-ada')
 for(const [action,payload] of Object.entries({invite:{},announceSet:{body:'x'},kick:{memberId},block:{memberId},setNickname:{nickname:'x'},leave:{},deleteGroup:{}}))
  assert.equal((await w.call('uid-cem',action,{groupId,...payload})).http,403,action)
 const answers=JSON.stringify([await w.call('uid-ada','get',{groupId}),await w.call('uid-ada','list'),await w.call('uid-cem','discover'),await w.call('uid-ada','memberProfile',{groupId,memberId,...lastDays()})])
 assert.match(answers,/"nickname":"Ada"/);assert.match(answers,/"nickname":"Efe"/)
 assert.doesNotMatch(answers,/uid-|firebase:|@|account|[0-9a-f]{64}/)
 // A new server instance finds the schema in place and leaves personal data alone.
 assert.equal((await apiHandler(cloudRequest({action:'save',revision:0,format:'packed-v2',content:packRaw()},{},await w.token('uid-ada')),w.env,{jwks:w.jwks})).status,200)
 const personal=w.DB.prepare('SELECT * FROM study').first(),before=w.log.length
 assert.equal((await post(auth,undefined,{...w.env,DB:{...w.env.DB}})).status,200)
 assert.equal(w.log.slice(before).some(sql=>/CREATE TABLE IF NOT EXISTS group/.test(sql)),false)
 assert.deepEqual(w.DB.prepare('SELECT epoch FROM groups_schema_meta ORDER BY epoch').all().results.map(row=>row.epoch),['companions-v1','feedback-v1','groups-v12','groups-v13','rolled'])
 assert.deepEqual(w.DB.prepare('SELECT * FROM study').first(),personal)
})
test('Grup üyeliği üç grupla sınırlıdır; tekrarlanan istek, başvuru ve onay tek kayıt bırakır',async t=>{
 const w=await groupWorld(t),groupId=crypto.randomUUID()
 const fields={groupId,name:'  Tıp\u202e   Yolu ',nickname:'Ada',access:'approval',description:'Bir\n\n\n\nİki'}
 assert.equal((await w.call('ada','create',fields)).groupId,groupId)
 assert.equal((await w.call('ada','create',fields)).groupId,groupId)
 assert.equal((await w.call('efe','create',fields)).http,409)
 const own=await w.call('ada','get',{groupId})
 assert.deepEqual([own.group.name,own.group.description,own.group.access,own.group.memberCount,own.me.role],['Tıp Yolu','Bir\n\nİki','approval',1,'founder'])
 for(const bad of [{name:''},{name:'x'.repeat(41)},{access:'gizli'},{groupId:'1'}])assert.equal((await w.call('cem','create',{...fields,groupId:crypto.randomUUID(),...bad})).http,400)
 for(const nickname of ['',' ','x'.repeat(25),'ada@mail.test'])assert.equal((await w.call('cem','join',{groupId,nickname})).error,'nickname')
 // Application, second application, withdrawal, approval.
 assert.equal((await w.call('efe','join',{groupId,nickname:'Efe'})).status,'pending')
 assert.equal((await w.call('efe','join',{groupId,nickname:'Efe Can'})).status,'pending')
 assert.deepEqual((await w.call('efe','list')).pending,[{id:groupId,name:'Tıp Yolu',memberCount:1,days:noDays}])
 assert.equal((await w.call('ada','list')).groups[0].requests,1)
 assert.equal((await w.call('efe','withdraw',{groupId})).http,200)
 assert.equal((await w.call('efe','list')).pending.length,0)
 await w.call('efe','join',{groupId,nickname:'Efe'})
 const {requests:[request]}=await w.call('ada','get',{groupId})
 assert.equal(request.nickname,'Efe')
 assert.equal((await w.call('efe','approve',{groupId,requestId:request.requestId})).http,403)
 assert.equal((await w.call('ada','approve',{groupId,requestId:request.requestId})).http,200)
 assert.equal((await w.call('ada','approve',{groupId,requestId:request.requestId})).http,404)
 assert.equal((await w.call('efe','join',{groupId,nickname:'Efe'})).status,'member')
 assert.equal((await w.call('efe','get',{groupId})).group.memberCount,2)
 assert.equal((await w.call('efe','get',{groupId})).requests.length,0)
 // Three groups at most, also when four requests arrive together.
 const raced=await Promise.all([1,2,3,4].map(n=>w.call('bora','create',{groupId:crypto.randomUUID(),name:'Yarış '+n,nickname:'Bora',access:'open'})))
 assert.deepEqual(raced.map(r=>r.http).sort(),[200,200,200,409])
 assert.equal(raced.find(r=>r.http===409).error,'group_limit')
 await w.call('bora','join',{groupId,nickname:'Bora'})
 const {requests:[full]}=await w.call('ada','get',{groupId})
 assert.equal((await w.call('ada','approve',{groupId,requestId:full.requestId})).error,'member_limit')
 assert.equal((await w.call('ada','reject',{groupId,requestId:full.requestId})).http,200)
 assert.equal((await w.call('ada','get',{groupId})).requests.length,0)
 assert.equal(w.DB.prepare('SELECT member_count FROM groups WHERE id=?').bind(groupId).first().member_count,2)
})
test('Katılırken silinen grup kimseyi içeri almaz ve üç haktan birini harcamaz',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada'),{batch}=w.env.DB
 let deleted=false
 w.env.DB.batch=async list=>{
  if(!deleted&&w.log.slice(-list.length).some(sql=>sql.startsWith('INSERT INTO group_members'))){deleted=true;await w.call('ada','deleteGroup',{groupId})}
  return batch(list)
 }
 assert.equal((await w.call('efe','join',{groupId,nickname:'efe'})).http,404)
 assert.equal(deleted,true)
 assert.equal(w.DB.prepare('SELECT COUNT(*) AS n FROM group_members').first().n,0)
})
test('Çıkarılan veya reddedilen kişi yalnız yönetici onayıyla döner, kendi ayrılan serbestçe döner',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada')
 await w.join(groupId,'efe')
 assert.equal((await w.call('efe','leave',{groupId})).http,200)
 await w.join(groupId,'efe')
 const {memberId}=await w.member(groupId,'efe')
 assert.equal((await w.call('ada','kick',{groupId,memberId})).http,200)
 assert.equal((await w.call('efe','get',{groupId})).me.memberId,null)
 assert.equal((await w.call('efe','list')).pending.length,0)
 assert.equal((await w.call('efe','join',{groupId,nickname:'efe'})).status,'pending')
 // Taking the application back does not reopen the door.
 await w.call('efe','withdraw',{groupId})
 assert.equal((await w.call('ada','get',{groupId})).requests.length,0)
 assert.equal((await w.call('efe','join',{groupId,nickname:'efe'})).status,'pending')
 const refuse=async()=>w.call('ada','reject',{groupId,requestId:(await w.call('ada','get',{groupId})).requests[0].requestId})
 assert.equal((await refuse()).http,200)
 assert.equal((await w.call('efe','join',{groupId,nickname:'efe'})).status,'pending')
 assert.equal((await w.call('ada','approve',{groupId,requestId:(await w.call('ada','get',{groupId})).requests[0].requestId})).http,200)
 assert.equal((await w.call('efe','leave',{groupId})).http,200)
 await w.join(groupId,'efe')
})
test('Özel gruba davetle girilir; kod her cihazda açılır, yenilenince eskisi kapanır, deneme sınırlıdır',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada',{access:'private',description:'Gizli açıklama'}),other=await w.group('ada',{access:'private'})
 assert.equal((await w.call('efe','join',{groupId,nickname:'efe'})).error,'invite_required')
 const {code}=await w.call('ada','invite',{groupId})
 assert.match(code,/^[2-9A-HJ-NP-Z]{8}$/)
 assert.equal((await w.call('ada','invite',{groupId})).code,code)
 assert.notEqual((await w.call('ada','invite',{groupId:other})).code,code)
 assert.equal(JSON.stringify(w.DB.prepare('SELECT * FROM group_invites').all().results).includes(code),false)
 // Typed by hand: lower case, a space or a dash make no difference.
 const typed=code.slice(0,4).toLowerCase()+' -'+code.slice(4)
 assert.deepEqual((await w.call('efe','resolveInvite',{inviteCode:typed})).group,{id:groupId,name:'Grup',description:'Gizli açıklama',access:'private',memberCount:1,days:noDays})
 assert.equal((await w.call('efe','join',{groupId:other,nickname:'efe',inviteCode:code})).error,'invite_invalid')
 assert.equal((await w.call('efe','join',{groupId,nickname:'efe',inviteCode:typed})).status,'member')
 assert.equal((await w.call('efe','invite',{groupId})).http,403)
 const renewed=(await w.call('ada','invite',{groupId,renew:true})).code
 assert.notEqual(renewed,code)
 assert.equal((await w.call('cem','resolveInvite',{inviteCode:code})).error,'invite_invalid')
 for(let i=0;i<7;i++)assert.equal((await w.call('cem','resolveInvite',{inviteCode:'YANLIS'+i})).error,'invite_invalid')
 assert.equal((await w.call('cem','join',{groupId,nickname:'cem',inviteCode:renewed})).error,'invite_limited')
 w.DB.prepare('UPDATE group_invite_attempts SET window_start=window_start-901').run()
 assert.equal((await w.call('cem','join',{groupId,nickname:'cem',inviteCode:renewed})).status,'member')
})
test('Grup yetkileri rol sırasına uyar, kuruculuk kabulle geçer',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada')
 await w.join(groupId,'efe','cem','bora')
 const id=async name=>(await w.member(groupId,name,'ada')).memberId
 const [ada,efe,cem,bora]=[await id('ada'),await id('efe'),await id('cem'),await id('bora')]
 const http=async(uid,action,payload={})=>(await w.call(uid,action,{groupId,...payload})).http
 assert.equal(await http('efe','setRole',{memberId:efe,role:'admin'}),403)
 assert.equal(await http('ada','setRole',{memberId:efe,role:'founder'}),400)
 assert.equal(await http('ada','setRole',{memberId:efe,role:'admin'}),200)
 assert.equal(await http('ada','setRole',{memberId:cem,role:'admin'}),200)
 for(const [action,payload] of Object.entries({updateGroup:{name:'Y',access:'open'},setRole:{memberId:bora,role:'admin'},transferOffer:{memberId:efe},transferCancel:{},deleteGroup:{}}))assert.equal(await http('efe',action,payload),403,action)
 assert.equal(await http('efe','kick',{memberId:ada}),403)
 assert.equal(await http('efe','kick',{memberId:cem}),403)
 assert.equal(await http('efe','kick',{memberId:efe}),403)
 assert.equal(await http('bora','kick',{memberId:cem}),403)
 assert.equal(await http('efe','kick',{memberId:bora}),200)
 assert.equal((await w.call('ada','leave',{groupId})).error,'founder_must_transfer')
 assert.equal(await http('ada','transferOffer',{memberId:cem}),200)
 assert.deepEqual((await w.call('cem','get',{groupId})).transfer,{mine:true,offered:false})
 assert.equal(await http('efe','transferAccept'),403)
 assert.equal(await http('ada','transferCancel'),200)
 assert.equal(await http('cem','transferAccept'),403)
 await http('ada','transferOffer',{memberId:cem})
 assert.equal(await http('cem','transferAccept'),200)
 assert.deepEqual((await w.call('ada','get',{groupId})).members.map(row=>row.nickname+':'+row.role).sort(),['ada:member','cem:founder','efe:admin'])
 assert.equal(await http('ada','leave'),200)
 const update={name:'Yeni ad',description:'Yeni',access:'private'}
 assert.equal(await http('cem','updateGroup',update),200)
 assert.deepEqual((await w.call('efe','get',{groupId})).group,{id:groupId,...update,memberCount:2,days:noDays})
 assert.equal(await http('efe','setNickname',{nickname:'Efe Can'}),200)
 assert.equal((await w.member(groupId,'Efe Can','cem')).role,'admin')
 const {socket}=await w.screen('efe',groupId)
 assert.equal(await http('cem','deleteGroup'),200)
 assert.deepEqual([socket.sent.at(-1).type,socket.code],['left',4003])
 for(const table of ['groups','group_members','group_invites','group_announcements'])assert.equal(w.DB.prepare('SELECT COUNT(*) AS n FROM '+table).first().n,0,table)
})
test('Hesabı silinen kurucunun grubu yaşar; tek başınaysa kapanır ve kişisel kayıt kalmaz',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada'),alone=await w.group('ada')
 await w.join(groupId,'cem','efe','bora')
 const id=async name=>(await w.member(groupId,name,'efe')).memberId
 const erase=async uid=>{
  const cloud=async payload=>apiHandler(cloudRequest({format:'packed-v2',...payload},{},await w.token(uid)),w.env,{jwks:w.jwks})
  assert.equal((await cloud({action:'save',revision:0,content:packRaw()})).status,200)
  assert.deepEqual(await (await cloud({action:'remove',revision:1})).json(),{deleted:true})
 }
 const now=Date.now()
 await w.credit('ada',[[now-hour,now]])
 await w.call('ada','setRole',{groupId,memberId:await id('bora'),role:'admin'})
 await w.call('ada','transferOffer',{groupId,memberId:await id('efe')})
 await erase('ada')
 const after=await w.call('efe','get',{groupId})
 assert.deepEqual([after.me.role,after.group.memberCount,after.transfer],['founder',3,null])
 assert.equal(w.DB.prepare('SELECT COUNT(*) AS n FROM groups WHERE id=?').bind(alone).first().n,0)
 for(const table of ['group_members','social_daily','social_spans','group_companions'])assert.equal(w.DB.prepare('SELECT COUNT(*) AS n FROM '+table+' WHERE account_id=?').bind(accountOf('ada')).first().n,0,table)
 // Without an offer a manager follows, then the longest member.
 await erase('efe')
 assert.equal((await w.call('bora','get',{groupId})).me.role,'founder')
 await erase('bora')
 assert.equal((await w.call('cem','get',{groupId})).me.role,'founder')
})
test('Kronometre olayı odaya tek istekle ulaşır, çalışan süre veritabanına yazılmaz',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-23T09:00:00Z')})
 const w=await groupWorld(t),groupId=await w.group('ada'),second=await w.group('ada')
 await w.join(groupId,'efe')
 const {socket}=await w.screen('efe',groupId),{memberId}=await w.member(groupId,'ada')
 const event=(status,elapsed)=>w.call('ada','timer',{status,elapsed,lesson:3,now:Date.now()})
 w.log.length=0;for(const id of [groupId,second])w.roomOf(id).calls.length=0
 assert.deepEqual(await event('studying',5000),{groups:2,credit:null,http:200})
 assert.equal(w.log.some(sql=>/^(INSERT|UPDATE|DELETE)/.test(sql)),false)
 assert.deepEqual([w.roomOf(groupId).calls,w.roomOf(second).calls],[['/presence'],['/presence']])
 assert.deepEqual(socket.sent.at(-1),{type:'presence',member:memberId,status:'studying',elapsed:5000,lesson:3,updatedAt:Date.now(),who:['ada','founder',0,0,0,'moon']})
 t.mock.timers.tick(60000)
 const seen=await w.member(groupId,'ada','efe')
 assert.deepEqual([seen.status,seen.live,seen.totals],['studying',{elapsed:65000,lesson:3},[0,0,0]])
 assert.equal((await w.call('efe','list')).groups[0].studyingCount,1)
 const room=await w.call('efe','get',{groupId})
 assert.deepEqual([room.studyingCount,room.members.filter(row=>row.live).map(row=>row.memberId)],[1,[memberId]])
 const {groups:[card]}=await w.call('efe','list')
 assert.deepEqual([card.studyingCount,card.studying,card.liveMs],[1,[[memberId,65000,'moon']],65000])
 // The companion on the cover shows the whole day, the finished sessions of today included.
 w.DB.prepare('INSERT INTO social_daily(account_id,day,ms) VALUES(?,?,?)').bind(accountOf('ada'),'2026-12-23',2*hour).run()
 assert.deepEqual((await w.call('efe','list')).groups[0].studying,[[memberId,2*hour+65000,'moon']])
 w.DB.prepare('DELETE FROM social_daily').run()
 await event('break',65000);t.mock.timers.tick(60000)
 assert.deepEqual((await w.member(groupId,'ada','efe')).live,{elapsed:65000,lesson:3})
 assert.equal((await w.call('efe','list')).groups[0].studyingCount,0)
 // An app that never came back is not shown as studying for ever.
 await event('studying',65000);t.mock.timers.tick(4*hour+1)
 assert.equal((await w.member(groupId,'ada','efe')).status,'idle')
 assert.equal((await w.call('ada','timer',{status:'uçuyor'})).http,400)
 // Starting a session opens the group screen with the same request.
 const opened=await w.call('ada','timer',{status:'studying',elapsed:0,open:groupId})
 assert.deepEqual([opened.groups,opened.room.group.id,opened.room.me.memberId,opened.room.members.find(row=>row.memberId===memberId).status],[2,groupId,memberId,'studying'])
 // A device that does not know a group of its own yet gets the one joined last.
 for(const open of ['any',crypto.randomUUID()])assert.equal((await w.call('efe','timer',{status:'studying',elapsed:0,open})).room.group.id,groupId)
 assert.equal((await w.call('cem','timer',{status:'studying',elapsed:0,open:groupId})).room,undefined)
})
test('Biten süre hesap başına bir kez sayılır, ileri tarihli ve uydurma süre eklenmez',async t=>{
 const now=Date.parse('2026-12-23T17:00:00Z')
 t.mock.timers.enable({apis:['Date'],now})
 const w=await groupWorld(t),groupId=await w.group('ada'),today=async()=>(await w.member(groupId,'ada')).totals[0]
 assert.equal(await w.credit('ada',[[now-2*hour,now-hour]]),'credited')
 assert.equal(await w.credit('ada',[[now-2*hour,now-hour]]),'duplicate')
 assert.equal(await today(),hour)
 // A second device overlapping the first: only the new minutes count.
 assert.equal(await w.credit('ada',[[now-3*hour,now-hour/2]]),'credited')
 assert.equal(await today(),2.5*hour)
 const same=[[now-5*hour,now-4*hour]]
 assert.deepEqual((await Promise.all([1,2,3].map(()=>w.credit('ada',same)))).sort(),['credited','duplicate','duplicate'])
 assert.equal(await today(),3.5*hour)
 for(const parts of [[],'x',[[now,now-1]],[[now-hour,now+3*60000]],[[now-13*hour,now]],[[now-8*24*hour,now-8*24*hour+hour]],[[now-hour,now],[now-3*hour,now-2*hour]],[['a',1]],Array(101).fill([now-hour,now])])
  assert.equal(await w.credit('ada',parts),'rejected')
 assert.equal(await w.credit('ada',null,{credit:{parts:[[now-hour,now]],lesson:'<b>'}}),'rejected')
 // Three forged sessions of twelve hours cannot exceed the real day.
 for(let i=0;i<3;i++)await w.credit('ada',[[now-12*hour,now]])
 assert.equal(await today(),12*hour)
 // A device clock that runs ten minutes fast is corrected.
 t.mock.timers.setTime(now+24*hour)
 const ahead=Date.now()+600000
 assert.equal(await w.credit('ada',[[ahead-hour,ahead]],{now:ahead}),'credited')
 assert.equal(await today(),hour)
 assert.equal(w.DB.prepare('SELECT MAX(ended_at) AS last FROM social_spans').first().last,Date.now())
 // The hours of a session are kept for 35 days, long enough for the month on a member's page.
 t.mock.timers.setTime(now+37*24*hour)
 await w.credit('ada',[[Date.now()-hour,Date.now()]])
 assert.equal(w.DB.prepare('SELECT COUNT(*) AS n FROM social_spans').first().n,1)
})
test('Geçmişten silinen oturum gruptan da düşer, geç gelen kopyası geri getirmez',async t=>{
 const now=Date.parse('2026-12-23T17:00:00Z')
 t.mock.timers.enable({apis:['Date'],now})
 const w=await groupWorld(t),groupId=await w.group('ada'),night=[[now-10*hour,now-6*hour],[now-5*hour,now-hour]]
 const remove=(parts,lesson=4)=>w.credit('ada',null,{credit:{lesson,parts,remove:true}}),room=()=>w.call('ada','get',{groupId})
 const {socket}=await w.screen('ada',groupId)
 assert.equal(await w.credit('ada',[[now-6*hour,now-5*hour]],{credit:{lesson:7,parts:[[now-6*hour,now-5*hour]]}}),'credited')
 assert.equal(await w.credit('ada',night),'credited')
 assert.equal((await room()).group.days[6],9*hour)
 // Two devices delete it together; the hour studied in between belongs to another session.
 assert.deepEqual((await Promise.all([remove(night),remove(night)])).sort(),['duplicate','removed'])
 const told=socket.sent.findLast(message=>message.totals)
 assert.deepEqual(told.totals,[hour,hour,hour])
 const {group,members:[mine]}=await room()
 assert.equal(group.days[6],hour)
 assert.deepEqual([mine.totals,(await w.call('ada','memberProfile',{groupId,memberId:mine.memberId,...lastDays()})).days.map(row=>row.subjects)],[[hour,hour,hour],[{4:0,7:hour}]])
 assert.equal(await w.credit('ada',night),'duplicate')
 assert.equal((await w.member(groupId,'ada')).totals[0],hour)
 assert.equal(await remove([[now-8*24*hour,now-8*24*hour+hour]]),'rejected')
})
test('Gün Türkiye saatiyle 06.00’da değişir, dönemler kayar; katılmadan önceki günler gruba yazılmaz',async t=>{
 const morning=Date.parse('2026-12-28T03:00:00Z')
 t.mock.timers.enable({apis:['Date'],now:morning-30*60000})
 const w=await groupWorld(t),groupId=await w.group('ada')
 assert.equal(await w.credit('ada',[[morning-2*hour,morning-hour]]),'credited')
 // The session runs into the next day; the last 7 and 30 days keep both.
 t.mock.timers.setTime(morning+90*60000)
 assert.equal(await w.credit('ada',[[morning-30*60000,morning+hour]],{credit:{lesson:7,parts:[[morning-30*60000,morning+hour]]}}),'credited')
 assert.deepEqual(w.DB.prepare('SELECT day,ms FROM social_daily ORDER BY day').all().results.map(row=>[row.day,row.ms]),[['2026-12-27',1.5*hour],['2026-12-28',hour]])
 const mine=await w.member(groupId,'ada')
 assert.deepEqual(mine.totals,[hour,2.5*hour,2.5*hour])
 const profile=await w.call('ada','memberProfile',{groupId,memberId:mine.memberId,...lastDays()})
 // A member's page gets every day with its lessons and the hours behind them.
 assert.deepEqual(profile.days,[{day:'2026-12-27',ms:1.5*hour,subjects:{4:hour,7:hour/2}},{day:'2026-12-28',ms:hour,subjects:{7:hour}}])
 assert.deepEqual(profile.sessions,[[[morning-2*hour,morning-hour,4]],[[morning-30*60000,morning+hour,7]]])
 // One day alone cuts the session at six; more than a month or no dates are refused.
 const part=(from,to)=>w.call('ada','memberProfile',{groupId,memberId:mine.memberId,from,to})
 assert.deepEqual((await part('2026-12-28','2026-12-28')).sessions,[[[morning,morning+hour,7]]])
 for(const range of [['2026-11-01','2026-12-28'],['2026-12-28','2026-12-27'],['dün','bugün'],[]])assert.equal((await part(...range)).http,400,range.join())
 const later=await w.group('efe')
 await w.join(later,'ada')
 assert.deepEqual((await w.member(later,'ada')).totals,[hour,hour,hour])
 assert.deepEqual([(await w.call('ada','get',{groupId})).group.days.slice(5),(await w.call('ada','get',{groupId:later})).group.days.slice(5)],[[1.5*hour,hour],[0,hour]])
 // The days leave the last 7 one by one and the last 30 later.
 t.mock.timers.setTime(Date.parse('2027-01-03T09:00:00Z'))
 assert.deepEqual((await w.member(groupId,'ada')).totals,[0,hour,2.5*hour])
 assert.deepEqual((await w.call('ada','get',{groupId})).group.days,[hour,0,0,0,0,0,0])
 t.mock.timers.setTime(Date.parse('2027-01-28T09:00:00Z'))
 assert.deepEqual((await w.member(groupId,'ada')).totals,[0,0,0])
})
test('Grubun son 7 günü üyelerinin süresidir: katılan getirir, ayrılan götürür, gece eskisi düşer',async t=>{
 const now=Date.parse('2026-12-23T09:00:00Z')
 t.mock.timers.enable({apis:['Date'],now})
 const w=await groupWorld(t),groupId=await w.group('ada')
 const study=(uid,hours,end=Date.now())=>w.credit(uid,[[end-hours*hour,end]])
 // The cover, the page, the order of Discover and the ranking must always agree.
 const total=async()=>{
  const {group,members}=await w.call('ada','get',{groupId,limit:500}),card=(await w.call('cem','discover')).groups.find(row=>row.id===groupId)
  const ms=group.days.reduce((a,b)=>a+b)
  assert.deepEqual(card.days,group.days)
  assert.equal(w.DB.prepare('SELECT week_ms FROM groups WHERE id=?').bind(groupId).first().week_ms,ms)
  assert.equal(members.reduce((sum,row)=>sum+row.totals[1],0),ms)
  return ms/hour
 }
 await study('ada',2)
 await study('efe',1);await w.join(groupId,'efe')
 assert.equal(await total(),2,'gruba girmeden önce hiç grubu olmayan hesabın süresi sayılmaz')
 await study('efe',3)
 assert.equal(await total(),5)
 // A session that arrives a day late lands on its own day.
 await study('ada',1,now-24*hour)
 assert.equal(await total(),5,'katılmadan önceki gün')
 t.mock.timers.setTime(now+24*hour)
 await study('ada',1);await study('efe',1,now)
 assert.equal(await total(),6)
 // Someone who already studied today in another group brings that day along.
 const other=await w.group('bora');await study('bora',4);await w.join(groupId,'bora')
 assert.equal(await total(),10)
 const id=async name=>(await w.member(groupId,name,'ada')).memberId
 assert.equal((await w.call('efe','leave',{groupId})).http,200)
 assert.equal(await total(),7)
 assert.equal((await w.call('ada','kick',{groupId,memberId:await id('bora')})).http,200)
 assert.equal(await total(),3)
 assert.equal((await w.call('bora','get',{groupId:other})).group.days[6],4*hour)
 // Seven days later only the second day is left, then nothing.
 t.mock.timers.setTime(now+7*24*hour)
 assert.equal(await total(),1)
 t.mock.timers.setTime(now+30*24*hour)
 assert.equal(await total(),0)
 assert.equal(w.DB.prepare('SELECT days FROM groups WHERE id=?').bind(groupId).first().days,'{}')
})
test('Eski önizleme veritabanı yeni sürüme geçer, var olan süreler gruba yazılır',async t=>{
 // SQLite's date('now') uses the real clock. Keep the fixture within its seven-day window and clear of the study-day boundary.
 const noonUTC=new Date().setUTCHours(12,0,0,0)
 t.mock.timers.enable({apis:['Date'],now:noonUTC})
 const w=await groupWorld(t),groupId=await w.group('ada'),now=Date.now()
 await w.credit('ada',[[now-hour,now]])
 const {days}=(await w.call('ada','get',{groupId})).group
 w.DB.prepare('DROP INDEX groups_week').run()
 for(const column of ['days','week_ms'])w.DB.prepare('ALTER TABLE groups DROP COLUMN '+column).run()
 w.DB.prepare("DELETE FROM groups_schema_meta WHERE epoch='groups-v13'").run()
 w.DB.prepare('CREATE INDEX groups_member_count ON groups(member_count, id)').run()
 const env={...w.env,DB:{...w.env.DB}},response=await apiHandler(new Request(host+'/api/groups',{method:'POST',headers:{Authorization:'Bearer '+await w.token('ada'),'content-type':'application/json'},body:JSON.stringify({action:'get',groupId})}),env,{jwks:w.jwks})
 assert.deepEqual((await response.json()).group.days,days)
 assert.equal(w.DB.prepare('SELECT week_ms FROM groups').first().week_ms,hour)
 assert.equal(w.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='groups_member_count'").first().n,0)
})
test('Üye olmayan açık grubun içini görür, özel grubun yalnız kapağını; yönetim bilgisi üyelerde kalır',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada',{access:'approval'}),secret=await w.group('ada',{access:'private'})
 await w.credit('ada',[[Date.now()-1000,Date.now()]])
 await w.call('ada','announceSet',{groupId,body:'Yalnız üyelere'})
 await w.call('cem','join',{groupId,nickname:'Cem'})
 const seen=await w.call('efe','get',{groupId}),[ada]=seen.members
 assert.deepEqual([seen.me,seen.members.length,ada.nickname,ada.totals],[{memberId:null,role:null,asked:false},1,'ada',[1000,1000,1000]])
 assert.deepEqual([seen.announcements,seen.requests,seen.transfer],[[],[],null])
 assert.equal((await w.call('cem','get',{groupId})).me.asked,true)
 assert.deepEqual((await w.call('efe','memberProfile',{groupId,memberId:ada.memberId,...lastDays()})).days[0].ms,1000)
 assert.equal((await w.screen('efe',groupId)).status,101)
 assert.equal((await w.call('efe','report',{groupId,kind:'member',memberId:ada.memberId,reason:'x'})).http,200)
 const inside=(await w.call('ada','get',{groupId:secret})).me.memberId
 for(const [action,payload] of Object.entries({get:{},memberProfile:{memberId:inside,...lastDays()},report:{kind:'member',memberId:inside,reason:'x'}}))assert.equal((await w.call('efe',action,{groupId:secret,...payload})).http,403,action)
 assert.equal((await w.screen('efe',secret)).status,403)
 assert.equal((await w.call('efe','discover')).groups.find(row=>row.id===secret).days[6],1000)
 // A visitor blocked by a member does not see that member.
 const shared=await w.group('efe');await w.join(shared,'ada')
 await w.call('ada','block',{groupId:shared,memberId:(await w.member(shared,'efe')).memberId})
 assert.equal((await w.call('efe','get',{groupId})).members[0].blocked,true)
 assert.equal((await w.call('efe','memberProfile',{groupId,memberId:ada.memberId,...lastDays()})).http,403)
})
test('Sıralama hazır okunur; istek başına sorgu üye sayısıyla artmaz',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-23T09:00:00Z')})
 const w=await groupWorld(t),small=await w.group('efe'),groupId=await w.group('ada')
 const day=n=>'2026-12-'+String(n).padStart(2,'0')
 for(let i=1;i<=120;i++){
  w.DB.prepare("INSERT INTO group_members(group_id,account_id,member_id,role,joined,nickname) VALUES(?,?,?,'member',0,?)").bind(groupId,'kişi-'+i,crypto.randomUUID(),'Üye '+i).run()
  for(const [n,ms] of [[23,i*60000],[21,(121-i)*300000],[2,hour]])w.DB.prepare('INSERT INTO social_daily(account_id,day,ms) VALUES(?,?,?)').bind('kişi-'+i,day(n),ms).run()
 }
 const cost=async run=>{w.log.length=0;await run();return w.log.length}
 let room=await w.call('ada','get',{groupId})
 assert.deepEqual([room.total,room.members.length,room.members[0].nickname,room.members[0].rank],[121,51,'Üye 120',1])
 assert.deepEqual([room.members.at(-1).nickname,room.members.at(-1).rank],['ada',121])
 w.log.length=0
 room=await w.call('ada','get',{groupId,period:'week'})
 assert.equal(room.members[0].nickname,'Üye 1')
 assert.equal(w.log.some(sql=>/social_daily/.test(sql)),false)
 assert.equal((await w.call('ada','get',{groupId,period:'month',limit:500})).members.length,121)
 await w.call('efe','get',{groupId:small})
 const now=Date.now(),finish=(uid,offset)=>()=>w.credit(uid,[[now-offset-1000,now-offset]])
 assert.equal(await cost(()=>w.call('ada','get',{groupId})),await cost(()=>w.call('efe','get',{groupId:small})))
 assert.equal(await cost(finish('ada',5000)),await cost(finish('efe',5000)))
 // The finished session is already in the ready ranking; a new day reads the ranking once.
 w.log.length=0
 assert.deepEqual((await w.call('ada','get',{groupId})).members.at(-1).totals,[1000,1000,1000])
 t.mock.timers.tick(19*hour)
 room=await w.call('ada','get',{groupId,limit:500})
 assert.deepEqual(room.members.find(row=>row.nickname==='ada').totals,[0,1000,1000])
 assert.deepEqual(room.members.find(row=>row.nickname==='Üye 120').totals,[0,120*60000+300000,120*60000+300000+hour])
 await w.call('ada','get',{groupId})
 assert.equal(w.log.filter(sql=>/social_daily/.test(sql)).length,1)
})
test('Söz yalnız çalışan üyeye gider, dakikada bir gönderilir ve hiçbir yere yazılmaz',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-23T09:00:00Z')})
 const w=await groupWorld(t),groupId=await w.group('ada');await w.join(groupId,'efe')
 const {socket}=await w.screen('efe',groupId),ada=await w.member(groupId,'ada'),efe=await w.member(groupId,'efe')
 const cheer=(uid,memberId,kind=0)=>w.call(uid,'cheer',{groupId,memberId,kind}).then(answer=>answer.http)
 assert.equal(await cheer('ada',efe.memberId),429)
 await w.call('efe','timer',{status:'studying',elapsed:0,lesson:3,now:Date.now()})
 w.log.length=0
 assert.equal(await cheer('ada',efe.memberId,1),200)
 assert.deepEqual(socket.sent.at(-1),{type:'cheer',from:ada.memberId,to:efe.memberId,kind:1})
 assert.equal(w.log.some(sql=>/^(INSERT|UPDATE|DELETE)/.test(sql)),false)
 t.mock.timers.tick(59000);assert.equal(await cheer('ada',efe.memberId),429)
 t.mock.timers.tick(1000);assert.equal(await cheer('ada',efe.memberId),200)
 assert.equal(await cheer('ada',efe.memberId,2),400)
 // The room may sleep in between; the sender's open screen still remembers.
 await w.screen('ada',groupId);t.mock.timers.tick(60000);assert.equal(await cheer('ada',efe.memberId),200)
 const room=w.roomOf(groupId);room.object=new GroupRoom(room.ctx,{})
 assert.equal(await cheer('ada',efe.memberId),429)
 t.mock.timers.tick(60000);assert.equal(await cheer('ada',efe.memberId),200)
 assert.deepEqual([await cheer('efe',efe.memberId),await cheer('ada',efe.memberId,'<b>'),await cheer('yabancı',efe.memberId)],[400,400,403])
})
test('Engellenen üyeler birbirini görmez, engel kalkınca yeniden görür',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada')
 await w.join(groupId,'efe','cem')
 const [ada,efe]=[(await w.member(groupId,'ada')).memberId,(await w.member(groupId,'efe')).memberId]
 const open=(await w.screen('efe',groupId)).socket
 assert.equal((await w.call('ada','block',{groupId,memberId:efe})).http,200)
 assert.equal(open.code,4002)
 const seenBy=async(uid,memberId)=>(await w.call(uid,'get',{groupId})).members.find(row=>row.memberId===memberId)
 assert.deepEqual(await seenBy('ada',efe),{memberId:efe,blocked:true,blockedByMe:true,rank:3})
 assert.deepEqual(await seenBy('efe',ada),{memberId:ada,blocked:true,blockedByMe:false,rank:3})
 assert.equal((await seenBy('cem',ada)).nickname,'ada')
 for(const [uid,memberId] of [['ada',efe],['efe',ada]])assert.equal((await w.call(uid,'memberProfile',{groupId,memberId,...lastDays()})).http,403)
 const [blocked,free]=[(await w.screen('efe',groupId)).socket,(await w.screen('cem',groupId)).socket]
 await w.call('ada','timer',{status:'studying',elapsed:0,now:Date.now()})
 assert.deepEqual([blocked.sent.some(m=>m.type==='presence'),free.sent.some(m=>m.type==='presence')],[false,true])
 assert.equal((await w.call('efe','unblock',{groupId,memberId:ada})).http,200)
 assert.equal((await seenBy('ada',efe)).blocked,true)
 assert.equal((await w.call('ada','unblock',{groupId,memberId:efe})).http,200)
 assert.equal((await seenBy('efe',ada)).nickname,'ada')
})
test('Keşfet son 7 günün süresine göre sıralanır, Türkçe harfe ve büyük harfe takılmaz',async t=>{
 const w=await groupWorld(t),crowded=await w.group('ada',{name:'İstanbul Şafağı',description:'Erken kalkanlar'}),secret=await w.group('ada',{name:'Gizli Çalışma',access:'private',description:'Görünmemeli'})
 for(let i=1;i<=22;i++)await w.group('kurucu-'+i,{name:'Sıradan '+i,access:'approval'})
 await w.join(crowded,'efe')
 const quiet=await w.group('dila',{name:'Az Kişi Çok Çalışma'})
 await w.credit('dila',[[Date.now()-5000,Date.now()]])
 const find=async(q,page=1)=>w.call('cem','discover',{q,page}),names=async q=>(await find(q)).groups.map(row=>row.name)
 const first=await find('')
 assert.deepEqual([first.groups[0].id,first.groups[0].days,first.groups.length,first.hasMore],[quiet,[0,0,0,0,0,0,5000],20,true])
 // Equal times are ordered by member count.
 assert.deepEqual([first.groups[1].name,first.groups[1].memberCount],['İstanbul Şafağı',2])
 const rest=await find('',2)
 assert.deepEqual([rest.groups.length,rest.hasMore],[5,false])
 assert.equal(new Set([...first.groups,...rest.groups].map(row=>row.id)).size,25)
 for(const q of ['istanbul','ISTANBUL','safagi','İSTANBUL ŞAFAĞI'])assert.deepEqual(await names(q),['İstanbul Şafağı'],q)
 assert.deepEqual(await names('GİZLİ calisma'),['Gizli Çalışma'])
 for(const q of ['%','_',"'"])assert.deepEqual(await names(q),[],q)
 const hidden=(await find('gizli')).groups[0]
 assert.deepEqual(hidden,{id:secret,name:'Gizli Çalışma',description:'',access:'private',memberCount:1,days:noDays})
})
test('Duyuruları yöneticiler yazar; bildirimler sınırlıdır ve yalnız inceleme yetkilisine açılır',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada')
 w.env.ODAK_GROUP_REVIEWERS=accountOf('yetkili')
 await w.join(groupId,'efe')
 const say=(uid,body,id)=>w.call(uid,'announceSet',{groupId,body,id}),news=async()=>(await w.call('efe','get',{groupId})).announcements
 assert.equal((await say('efe','Merhaba')).http,403)
 for(const body of ['',' \u200b ','x'.repeat(281)])assert.equal((await say('ada',body)).http,400)
 assert.equal((await say('ada','<b>Pazar</b> deneme')).http,200)
 const [post]=await news()
 assert.deepEqual(Object.keys(post).sort(),['body','created','id'])
 assert.equal((await say('ada','Cumartesi deneme',post.id)).http,200)
 assert.deepEqual((await news()).map(row=>row.body),['Cumartesi deneme'])
 for(let i=0;i<7;i++)await say('ada','Duyuru '+i)
 assert.equal((await say('ada','Dokuzuncu')).error,'announce_limit')
 assert.equal((await w.call('efe','announceDelete',{groupId,id:post.id})).http,403)
 assert.equal((await w.call('ada','announceDelete',{groupId,id:post.id})).http,200)
 assert.equal((await news()).length,7)
 const report=(uid,payload)=>w.call(uid,'report',{groupId,reason:'Uygunsuz',...payload}),{memberId}=await w.member(groupId,'ada')
 assert.equal((await report('efe',{kind:'member',memberId})).http,200)
 assert.equal((await report('efe',{kind:'member',memberId})).http,200)
 assert.equal((await report('ada',{kind:'member',memberId})).http,400)
 assert.equal((await report('efe',{kind:'announcement',announcementId:crypto.randomUUID()})).http,404)
 assert.equal((await w.call('ada','reportList')).http,403)
 const {reports}=await w.call('yetkili','reportList')
 assert.deepEqual(reports.map(row=>[row.kind,row.targetId,row.status]),[['member',memberId,'open']])
 assert.doesNotMatch(JSON.stringify(reports),/account|reporter|[0-9a-f]{64}/)
 assert.equal((await w.call('ada','reportReview',{id:reports[0].id,status:'closed'})).http,403)
 assert.equal((await w.call('yetkili','reportReview',{id:reports[0].id,status:'closed'})).http,200)
 for(let i=0;i<6;i++)await report('efe',{kind:'group'})
 assert.equal((await report('efe',{kind:'group'})).error,'report_limited')
 // Closed reports are deleted after ninety days.
 w.DB.prepare("UPDATE group_reports SET created=created-91*86400 WHERE target_kind='member'").run()
 await report('ada',{kind:'group'})
 assert.equal(w.DB.prepare("SELECT COUNT(*) AS n FROM group_reports WHERE target_kind='member'").first().n,0)
})
test('Canlı grup bağlantısı kimlik ister, çıkarılan üyeyi hemen ayırır',async t=>{
 const w=await groupWorld(t),groupId=await w.group('ada')
 await w.join(groupId,'efe')
 assert.equal((await w.screen('ada',groupId,'https://elsewhere.test')).status,403)
 assert.equal((await w.screen('',groupId)).status,401)
 assert.equal((await w.screen('ada',crypto.randomUUID())).status,403)
 assert.equal((await w.screen('ada','1')).status,400)
 const [ada,efe]=[(await w.screen('ada',groupId)).socket,(await w.screen('efe',groupId)).socket]
 const {version}=await w.call('ada','get',{groupId})
 assert.equal((await w.screen('ada',groupId)).socket.sent[0].version,version)
 const count=ada.sent.length
 await w.call('ada','announceSet',{groupId,body:'Merhaba'})
 assert.deepEqual([efe.sent.at(-1),ada.sent.length],[{type:'changed'},count])
 await w.call('ada','kick',{groupId,memberId:(await w.member(groupId,'efe')).memberId})
 assert.deepEqual([efe.sent.at(-1),efe.code],[{type:'left'},4003])
 assert.deepEqual(ada.sent.at(-1),{type:'changed'})
 for(let i=0;i<6;i++)assert.equal((await w.screen('ada',groupId)).status,101)
 assert.equal((await w.screen('ada',groupId)).status,429)
 w.env.GROUPS=undefined
 assert.equal((await w.screen('ada',groupId)).status,503)
 assert.equal((await w.call('ada','get',{groupId})).members[0].nickname,'ada')
})
test('Grup odası uykudan aynı durumla döner, eski olayı ve bayat sıralamayı kabul etmez',async()=>{
 const ctx=roomContext(),room=new GroupRoom(ctx,{}),now=Date.now(),starts=['2026-12-23','2026-12-17','2026-11-24']
 const [ada,efe]=['1','2'].map(n=>'00000000-0000-4000-8000-00000000000'+n)
 const post=async(path,body,target=room)=>(await target.fetch(new Request(host+path,{method:'POST',body:JSON.stringify(body)}))).status
 const live=async(target=room)=>(await target.fetch(new Request(host+'/live?board=1'))).json()
 assert.equal(await (await room.fetch(new Request(host+'/health'))).text(),'odak-groups-v1')
 assert.equal((await roomWorker.fetch(new Request(host+'/subscribe'),{})).status,404)
 const {version}=await live()
 assert.equal(await post('/presence',{member:ada,status:'studying',elapsed:1000,lesson:2,updatedAt:now}),204)
 assert.equal(await post('/presence',{member:ada,status:'idle',elapsed:0,updatedAt:now-1}),204)
 assert.equal((await live()).presence[ada].status,'studying')
 // A ranking read before that event is refused, a current one is kept.
 const members={[ada]:['Ada','founder',10,20,30],[efe]:['Efe','member',5,5,5]}
 assert.equal(await post('/board',{version,starts:[...starts],members}),409)
 assert.equal(await post('/board',{version:(await live()).version,starts:[...starts],members}),204)
 await post('/presence',{member:ada,status:'break',elapsed:9000,lesson:2,updatedAt:now+1})
 const woken=new GroupRoom(ctx,{}),state=await live(woken)
 assert.deepEqual([state.presence[ada].status,state.presence[ada].elapsed,state.board.members[efe]],['break',9000,members[efe]])
 assert.notEqual(state.version,version)
 // A finished session is added to the ranking; the first one of a new day drops yesterday's copy.
 await post('/presence',{member:ada,status:'idle',elapsed:0,updatedAt:now+2,starts,totals:[17,27,37]},woken)
 assert.deepEqual((await live(woken)).board.members,{[ada]:['Ada','founder',17,27,37],[efe]:['Efe','member',5,5,5]})
 await post('/presence',{member:efe,status:'idle',elapsed:0,updatedAt:now+3,starts:['2026-12-24','2026-12-18','2026-11-25'],totals:[1,6,6]},woken)
 assert.deepEqual([(await live(woken)).board,(await live(new GroupRoom(ctx,{}))).board],[null,null])
 const expired=new RoomSocket(),reader=new RoomSocket()
 expired.attachment={member:efe,expires:now/1000-1};reader.attachment={member:efe,expires:now/1000+60}
 ctx.acceptWebSocket(expired,[efe]);ctx.acceptWebSocket(reader,[efe])
 await post('/changed',{},woken)
 assert.deepEqual([expired.code,expired.sent.length,reader.sent],[4001,0,[{type:'changed'}]])
 await woken.webSocketMessage(reader,'merhaba')
 assert.equal(reader.code,1008)
 // In a crowded room one change does not make every open screen fetch again.
 const crowd=Array.from({length:51},()=>Object.assign(new RoomSocket(),{attachment:{member:efe,expires:now/1000+60}}))
 for(const socket of crowd)ctx.acceptWebSocket(socket,[efe])
 await post('/changed',{},woken)
 assert.equal(crowd.some(socket=>socket.sent.length),false)
 assert.equal(await post('/presence',{member:'x',status:'idle'},woken),400)
 const config=readFileSync(new URL('./groups/wrangler.jsonc',import.meta.url),'utf8')
 assert.match(config,/new_sqlite_classes/);assert.doesNotMatch(config,/odak-yks-db|odak-realtime/)
})
// The 31 study days up to today, the most a member's page asks for.
function lastDays(){const iso=ms=>new Date(ms-3*3600000).toISOString().slice(0,10);return {from:iso(Date.now()-30*86400000),to:iso(Date.now())}}
async function groupClient(t,{w,...options}={}){
 w??=await groupWorld(t)
 const sent=[],c=await client(t,{server:{env:w.env,jwks:w.jwks,tokenA:await w.token('uid-student-a'),tokenB:await w.token('uid-student-b')},...options})
 let fail=false
 c.setFetch(async(path,init)=>{
  if(path==='/api/groups')sent.push(JSON.parse(init.body))
  return fail?new Response('{}',{status:503}):apiHandler(new Request(host+path,init),w.env,{jwks:w.jwks})
 })
 c.run('save=()=>{};render=()=>{};db=seed();workspaceUid="uid-student-a"')
 return Object.assign(c,{w,sent,failServer(value){fail=value},settle:()=>c.run('groupLive.chain')})
}
test('Çalışan kronometre sayfa yenilenince sıfırlanmaz',async t=>{
 const a=await client(t),b=await client(t)
 a.run('db=seed();db.timer.parts=[[Date.now()-7200000,Date.now()-5400000,3]];db.timer.start=Date.now()-3600000;db.timer.s=3')
 b.run('db='+a.run('JSON.stringify(db)'))
 const ms=b.run('sum(capture().map(row=>row.ms))')
 assert.ok(ms>=5400000&&ms<5405000,String(ms))
})
test('Uygulama gruplar için yalnız kronometre olayında istek gönderir',async t=>{
 const c=await groupClient(t),events=()=>c.sent.splice(0).map(body=>body.status)
 // Without a group: one question a day, then silence.
 c.run('act("start")');await c.settle()
 assert.deepEqual(events(),['studying'])
 c.run('act("start");act("start")');await c.settle()
 assert.deepEqual(events(),[])
 await c.w.group('uid-student-a',{nickname:'Ada'});c.run('rememberGroups(1);db.timer=zero()')
 c.run('act("start")');await c.settle()
 assert.deepEqual(events(),['studying'])
 for(const {fn} of c.intervals)fn()
 c.run('tickGroupRoom();syncGroupRoom();syncGroupRoom()');await c.settle()
 assert.deepEqual(events(),[])
 c.run('act("start")');await c.settle()
 assert.deepEqual(events(),['break'])
 // A session that runs for hours confirms itself once an hour, only while the app is used.
 c.run('act("start")');await c.settle();events()
 c.run('groupLive.sentAt-=3600001;syncGroupRoom();syncGroupRoom()');await c.settle()
 assert.deepEqual(events(),['studying'])
 assert.doesNotMatch(readFileSync(new URL('./groups.js',import.meta.url),'utf8'),/setInterval\((?!tickGroupRoom,1000\))/)
})
test('Biten oturum çevrimdışıyken ve sunucu hatasında sırada bekler, bir kez eklenir',async t=>{
 const c=await groupClient(t),groupId=await c.w.group('uid-student-a',{nickname:'Ada'}),total=async()=>(await c.w.member(groupId,'Ada','uid-student-a')).totals[0]
 const finish=async minutes=>{
  c.run(`rememberGroups(1);queueGroupCredit('oturum-${minutes}',[[Date.now()-${minutes*60000},Date.now()-1000,4]],4);groupsPresenceChanged()`)
  await c.settle()
 }
 c.navigator.onLine=false
 await finish(2)
 assert.equal(c.sent.length,0)
 c.navigator.onLine=true;c.failServer(true)
 await finish(5)
 assert.equal(c.run('groupStore("groupCredits",[]).length'),2)
 c.sent.length=0
 c.run('syncGroupRoom()');await c.settle()
 assert.equal(c.sent.length,0)
 // A failed event is sent again after five minutes, together with what waits.
 c.failServer(false)
 c.run('groupLive.sentAt-=300001;syncGroupRoom()');await c.settle()
 assert.deepEqual(c.sent.map(body=>body.credit.timerRun),['oturum-2','oturum-5'])
 assert.equal(c.run('groupStore("groupCredits",[]).length'),0)
 const day=await total()
 assert.ok(day<=5*60000&&day>0,String(day))
 c.run('syncGroupRoom()');await c.settle()
 assert.equal(c.sent.length,2)
 c.run('queueGroupCredit("uzun",[[Date.now()-13*3600000,Date.now(),4]],4);groupsPresenceChanged()');await c.settle()
 assert.match(c.run("$('#msg').textContent"),/En fazla 12 saatlik/)
})
test('Başka cihazda gruba katılan kişinin bu cihazda bekleyen oturumu da eklenir',async t=>{
 const c=await groupClient(t),finish=name=>{c.run(`queueGroupCredit('${name}',[[Date.now()-5000,Date.now()-1000]],4);groupsPresenceChanged()`);return c.settle()}
 await finish('ilk')
 assert.equal(c.sent.length,1)
 assert.equal(c.run('waitingCredits()'),false)
 await finish('ikinci')
 assert.equal(c.sent.length,1)
 const groupId=await c.w.group('uid-student-a',{nickname:'Ada'})
 await c.run('loadHome()');await c.settle()
 assert.deepEqual(c.sent.slice(1).map(body=>body.credit?.timerRun||body.action),['list','ikinci'])
 assert.equal((await c.w.member(groupId,'Ada','uid-student-a')).totals[0],4000)
 assert.equal(c.run('waitingCredits()'),false)
})
test('Geri tuşu gruptan geldiği listeye döner',async t=>{
 const c=await groupClient(t),groupId=await c.w.group('uid-student-a',{nickname:'Ada'})
 const step=state=>{c.run('history').state=state;for(const fn of c.events['window:popstate'])fn({state})},shown=()=>c.run('groupState.view+" "+groupState.id')
 c.run("page='gruplar';location.hash='#gruplar'")
 await c.run(`groupsAct('groups-view','discover')`)
 await c.run(`openGroup('${groupId}')`)
 assert.deepEqual([shown(),c.run('history.state.group')],['detail '+groupId,groupId])
 step(null)
 assert.equal(c.run('groupState.view'),'discover')
 step({group:groupId})
 assert.equal(shown(),'detail '+groupId)
 // Steps between other pages are not the group page's business.
 c.run("location.hash='#planlayici'");step(null)
 assert.equal(shown(),'detail '+groupId)
})
test('Hesaptan çıkınca grup bilgisi ekranda, geçmişte ve gecikmiş yanıtta kalmaz',async t=>{
 const c=await groupClient(t),groupId=await c.w.group('uid-student-a',{nickname:'Ada'}),left=()=>c.run('JSON.stringify([groupState.view,groupState.id,groupState.home,groupState.detail,groupState.discover,history.state])')
 c.run("authScreen=()=>{};page='gruplar';location.hash='#gruplar'")
 await c.run('loadHome()');await c.run(`openGroup('${groupId}')`)
 assert.equal(c.run('groupState.detail.me.role+groupState.home.groups.length'),'founder1')
 c.setFetch(async(path,init)=>{const answer=await apiHandler(new Request(host+path,init),c.w.env,{jwks:c.w.jwks});c.run('logout()');return answer})
 await assert.rejects(c.run('loadHome()'),/auth/)
 assert.equal(left(),'["home","",null,null,null,null]')
})
test('Uygulamada silinen kronometre oturumu grup toplamından da düşer',async t=>{
 const c=await groupClient(t),groupId=await c.w.group('uid-student-a',{nickname:'Ada'}),total=async()=>(await c.w.member(groupId,'Ada','uid-student-a')).totals[0]
 c.run(`rememberGroups(1);modal=(heading,html,submit)=>{submit({})};db.timer={s:19,start:0,parts:[[Date.now()-5000,Date.now()-3000,19],[Date.now()-2000,Date.now()-1000,19]]}
  const run=timerIdentity(db.timer),parts=db.timer.parts;recordTimer(run,4);queueGroupCredit(run,parts,4);groupsPresenceChanged()`)
 await c.settle()
 assert.equal(await total(),3000)
 for(const id of c.run('db.sessions.map(row=>row.id).join()').split(','))c.run(`act('del','session','${id}')`)
 await c.settle()
 assert.equal(await total(),0)
 assert.equal(c.run('db.sessions.length+groupStore("groupCredits",[]).length'),0)
 // Time added by hand never reached the ranking, so nothing is sent for it.
 c.sent.length=0
 c.run("db.sessions=[{id:'elle',d:now(),ms:60000,s:4}];act('del','session','elle')");await c.settle()
 assert.equal(c.sent.length,0)
})
test('Grup sayfaları her durumu açıklar ve kullanıcı metnini kod olarak çalıştırmaz',async t=>{
 const c=await groupClient(t),page=()=>c.run('renderGroupsPage()'),evil='<img src=x onerror=alert(1)>'
 c.run('Date.now=()=>new Date(2026,11,23,12).getTime()') // Keep this single-day fixture clear of the 06:00 boundary.
 assert.match(page(),/aria-label="Yükleniyor"/)
 c.run('groupState.home={groups:[],pending:[]}')
 assert.match(page(),/Birlikte çalışın/);assert.match(page(),/Davet kodun mu var\?/)
 const days='[0,0,0,0,0,3600000,5400000]',quiet=`days:${days},studying:[],studyingCount:0,liveMs:0,requests:0`
 c.run(`groupState.homeAt=Date.now();groupState.home={groups:[{id:'g1',name:'${evil}',memberCount:1234,days:${days},studying:[['m2',1800000],['m3',900000]],studyingCount:2,liveMs:2700000,requests:3},{id:'g2',name:'İki',memberCount:1,${quiet}},{id:'g3',name:'Üç',memberCount:1,${quiet}}],pending:[{id:'g4',name:'Bekleyen',memberCount:9,days:${days}}]}`)
 // A cover tells who studies now and what the group finished in seven days, the same sum as in Discover.
 assert.doesNotMatch(page(),/<img src=x/)
 for(const text of [/2 kişi çalışıyor/,/1\.234 üye/,/aria-label="3 başvuru"/,/Onay bekleniyor/,/2 sa 30 dk<\/b><small>son 7 gün/])assert.match(page(),text)
 assert.doesNotMatch(page(),/3 sa 15 dk/)
 assert.match(page(),/En fazla üç gruba katılabilirsin/);assert.doesNotMatch(page(),/groups-create/)
 c.run(`groupState.view='discover';groupState.discover={groups:[{id:'g1',name:'A',description:'${evil}',access:'open',memberCount:3,days:${days}},{id:'g4',name:'B',description:'',access:'approval',memberCount:2,days:${days}},{id:'g5',name:'C',description:'',access:'private',memberCount:1,days:${days}}],hasMore:true}`)
 assert.doesNotMatch(c.run('groupDiscoverView()'),/<em>|<b>\d/)
 for(const text of [/Üyesin/,/Başvuruldu/,/Özel/,/<strong>2 sa 30 dk/,/groups-open:g4/,/groups-locked:g5/,/Daha fazla göster/])assert.match(page(),text)
 assert.doesNotMatch(page(),/<img src=x/)
 // Withdrawing an application clears the own list while Discover is on the screen.
 c.run('var own=groupState.home;groupState.home=null');assert.match(page(),/aria-label="Yükleniyor"/);c.run('groupState.home=own')
 c.run(`groupState.view='detail';groupState.id='g1';groupState.detail={group:{id:'g1',name:'${evil}',description:'${evil}',access:'open',memberCount:2,days:${days}},me:{memberId:'m1',role:'founder'},period:'day',total:2,studyingCount:1,
  members:[{memberId:'m1',nickname:'${evil}',role:'founder',status:'idle',totals:[7200000,7200000,7200000],live:null,rank:1},{memberId:'m2',nickname:'Efe',role:'member',status:'studying',totals:[0,0,0],live:{elapsed:3723000,lesson:0,seen:monoNow()},rank:2}],
  announcements:[{id:'a1',body:'${evil}',created:0}],requests:[{requestId:'r1',nickname:'${evil}'}],transfer:null}`)
 const room=page()
 assert.doesNotMatch(room,/<img src=x/)
 for(const text of [/1 kişi çalışıyor/,/01:02:03|01:02:04/,/Çalışmaya başla/,/Ayarlar, 1 başvuru bekliyor/,/<b>Sen<\/b>/])assert.match(room,text)
 c.run('openGroupRequests()');assert.doesNotMatch(c.run('dlg.innerHTML'),/<img src=x/)
 c.run('openGroupNews()');assert.doesNotMatch(c.run('dlg.innerHTML'),/<img src=x/)
 c.run("groupState.detail.me.role='member'");assert.doesNotMatch(page(),/groups-invite/)
 // A visitor sees the same page, with the way in instead of the timer.
 c.run("groupState.detail.me={memberId:null,role:null};groupState.home.groups=[]")
 assert.match(page(),/Gruba katıl/);assert.doesNotMatch(page(),/Çalışmaya başla|groups-settings|groups-invite|<b>Sen/)
 c.run("groupState.detail.group.access='approval'");assert.match(page(),/Katılmak için başvur/)
 c.run("groupState.detail.me.asked=true");assert.match(page(),/Başvurun yöneticilerin onayını bekliyor/)
 // A failed background refresh keeps the room; a failed first load says so.
 c.failServer(true);c.run('page="gruplar"')
 await c.run('refreshGroups(false,true)')
 assert.equal(c.run('groupState.error+!!groupState.detail'),'true')
 await c.run('refreshGroups()')
 assert.match(page(),/Gruplar yüklenemedi/)
 c.navigator.onLine=false
 await c.run('refreshGroups()')
 assert.match(page(),/Kişisel çalışman devam eder/)
 const form=c.run('groupsCreateForm()')
 for(const name of ['name','nickname','access','description'])assert.match(form,new RegExp('name="'+name+'"'))
 assert.doesNotMatch(form,/<select|capacity|category|icon/)
})
test('Davet bağlantısı kod veya bağlantı olarak okunur ve hesap açarken kaybolmaz',async t=>{
 const c=await groupClient(t),groupId=await c.w.group('kurucu',{access:'private',name:'Tıp Yolu'}),{code}=await c.w.call('kurucu','invite',{groupId})
 assert.equal(c.run(`readCode(' https://odak-yks.pages.dev/#gruplar/${code} ')`),code)
 assert.equal(c.run(`readCode('${code}')`),code)
 c.run(`let opened='';openInviteCode=value=>{opened=value};history={replaceState(a,b,url){location.hash=url}};location.hash='#gruplar/${code}';render=()=>{page=routePage(location.hash);syncGroupRoom()}`)
 assert.equal(c.run('groupInvite()'),code)
 c.run('authScreen()')
 assert.match(c.run('gate.innerHTML'),/Davet edildiğin gruba/)
 await c.run('createFirebaseWorkspace("Yeni öğrenci")')
 assert.deepEqual([c.run('opened'),c.run('location.hash'),c.run('page')],[code,'#gruplar','gruplar'])
 c.run("location.hash='#planlayici'")
 c.run('authScreen()')
 assert.doesNotMatch(c.run('gate.innerHTML'),/Davet edildiğin gruba/)
})
test('Bugün’de başlayan oturum grubu açar, oda aynı yanıtla gelir',async t=>{
 const c=await groupClient(t),shown=()=>c.run('[page,groupState.view,groupState.id,!!groupState.detail,groupState.error].join()')
 c.run('history={state:null,pushState(state,_,url){this.state=state;location.hash=url||location.hash},replaceState(state){this.state=state}};render=()=>{page=routePage(location.hash)}')
 const start=async()=>{
  c.sent.length=0
  c.run('db.timer=zero();location.hash="#bugun";render();Object.assign(groupState,emptyGroups());act("start")')
  const opened=c.run('page')
  await c.settle()
  return [opened,...c.sent.map(body=>body.action+(body.open?':'+body.open:''))]
 }
 // Without a group the session stays in Bugün, and the question is not repeated.
 assert.deepEqual(await start(),['bugun','timer:any']);assert.equal(shown(),'bugun,home,,false,')
 assert.deepEqual(await start(),['bugun'])
 // A device that does not know the group yet learns it from the answer.
 const groupId=await c.w.group('uid-student-a',{nickname:'Ada'});c.run('rememberGroups(1)')
 assert.deepEqual(await start(),['gruplar','timer:any']);assert.equal(shown(),'gruplar,detail,'+groupId+',true,')
 // From then on the group opens at once, still with a single request.
 assert.deepEqual(await start(),['gruplar','timer:'+groupId]);assert.equal(shown(),'gruplar,detail,'+groupId+',true,')
 assert.equal(c.run('history.state.session'),true)
 // Going on after a break opens the group as well, a pause does not.
 c.run('location.hash="#bugun";render();act("start")')
 assert.equal(c.run('page'),'bugun')
 c.run('act("start")')
 assert.equal(shown().slice(0,14),'gruplar,detail');await c.settle()
 assert.equal(shown(),'gruplar,detail,'+groupId+',true,')
 // The remembered group is gone: another own one takes its place.
 const other=await c.w.group('uid-student-a',{nickname:'Ada'});await c.w.call('uid-student-a','deleteGroup',{groupId})
 assert.deepEqual(await start(),['gruplar','timer:'+groupId]);assert.equal(shown(),'gruplar,detail,'+other+',true,')
 // The timer runs even if the server does not answer or there is no connection.
 c.failServer(true)
 assert.deepEqual(await start(),['gruplar','timer:'+other,'get']);assert.equal(shown(),'gruplar,detail,'+other+',false,Gruplar yüklenemedi.')
 assert.ok(c.run('db.timer.start')>0)
 c.navigator.onLine=false
 assert.deepEqual(await start(),['bugun'])
})
test('Grubu olmayan kişinin oturumu en son baktığı grubu açar',async t=>{
 const c=await groupClient(t),groupId=await c.w.group('kurucu')
 c.run('history={state:null,pushState(state,_,url){this.state=state;location.hash=url||location.hash},replaceState(state){this.state=state}};render=()=>{page=routePage(location.hash)};location.hash="#gruplar";render()')
 await c.run('loadHome()');await c.run(`showGroup('${groupId}')`)
 c.run('location.hash="#bugun";render();act("start")')
 assert.equal(c.run('[page,groupState.view,groupState.id,isVisitor(),groupState.opening].join()'),'gruplar,detail,'+groupId+',false,')
 await c.run('refreshGroups()')
 assert.equal(c.run('isVisitor()'),true)
})
test('Grup ekranları küçük ekranı ve azaltılmış hareketi destekler, yoldaş saat saat gelişir',async t=>{
 const css=readFileSync(new URL('./groups.css',import.meta.url),'utf8'),c=await groupClient(t)
 for(const rule of ['@media(max-width:800px)','@media(max-width:370px)','@media(prefers-reduced-motion:reduce)','[data-page=gruplar] #inside>header{display:none}'])assert.ok(css.includes(rule),rule)
 // On a phone the document stands still, so the bottom bar cannot be dragged along.
 assert.match(css,/\[data-page=gruplar\]:has\(#inside:not\(\[hidden\]\)\)\{position:fixed;inset:0;overflow:hidden/)
 assert.doesNotMatch(css+c.run('skyScene()'),/url\((?!#)|<img|NaN|undefined/)
 assert.deepEqual(JSON.parse(c.run('JSON.stringify([0,hourMs-1,hourMs,7.9*hourMs,8*hourMs,30*hourMs].map(stepOf))')),[0,0,1,7,8,8])
 const views=JSON.parse(c.run('JSON.stringify(Array.from({length:9},(_,step)=>drawMoon(step)))'))
 assert.equal(new Set(views).size,9)
 assert.doesNotMatch(views.join(),/NaN|undefined/)
 // Every hour adds something and the Moon is whole in all of them.
 assert.ok(views.every((view,step)=>!step||view.length>=views[step-1].length));assert.ok(views.every(view=>view.includes('<circle r="30"')))
 // Whoever does not study has the same split Moon, on a break or away and after any number of hours.
 const look=(status,hours)=>c.run(`companion(${hours}*hourMs,'${status}')`).replace(/ data-step="\d"| style="--t:[^"]*"/g,'')
 assert.equal(look('break',7),look('idle',0));assert.notEqual(look('studying',0),look('idle',0));assert.ok(!views.some(view=>view.includes(c.run('restMoon()'))))
 assert.equal(c.run('restMoon()').split('rotate(').length,3)
 assert.deepEqual(JSON.parse(c.run('JSON.stringify([5,6,12,18,23].map(hour=>dayPart(hour)))')),['night','morning','day','evening','night'])
 // The companion page needs no answer from the server and shows every hour.
 c.run("page='gruplar';groupState.view='mate'")
 assert.deepEqual([...c.run('groupsPage()').matchAll(/groups-mate:(\w+)"( class="chosen" aria-current="true")?.*?<b>(?:<svg.*?<\/svg>)?(.+?)<\/b>/gs)].map(([,kind,chosen,name])=>[kind,name,!!chosen]),
  [['moon','Ay',true],['earth','Dünya',false],['saturn','Satürn',false],['mars','Mars',false],['neptune','Neptün',false],['sun','Güneş',false]])
 c.run("openCompanion('moon')")
 assert.deepEqual([...c.run('dlg.innerHTML').matchAll(/<b>(\d+) saat<\/b>/g)].map(row=>+row[1]),[1,2,3,4,5,6,7,8])
 assert.equal(c.sent.length,0)
})
test('Dünya da ay gibi saat saat gelişir; seçilen yoldaşı gruptaki herkes görür',async t=>{
 const c=await groupClient(t),{w}=c,groupId=await w.group('uid-student-a',{nickname:'Ada'})
 const looks=JSON.parse(c.run('JSON.stringify(Array.from({length:9},(_,step)=>drawEarth(step)))'))
 assert.equal(new Set(looks).size,9);assert.doesNotMatch(looks.join()+c.run('restEarth()'),/NaN|undefined|LAND|HALF|ICE/)
 assert.ok(looks.every((view,step)=>view.includes('<circle r="30"')&&(!step||view.length>looks[step-1].length)))
 const idle=(kind,hours)=>c.run(`companion(${hours}*hourMs,'idle',{kind:'${kind}'})`).replace(/ data-step="\d"| style="--t:[^"]*"/g,'')
 assert.equal(idle('earth',7),idle('earth',0));assert.notEqual(idle('earth',0),idle('moon',0));assert.equal(idle('unknown',0),idle('moon',0))
 // Everybody starts with the Moon. The choice counts in every group, also in later ones.
 await w.join(groupId,'efe')
 assert.deepEqual((await w.call('efe','get',{groupId})).members.map(row=>row.companion),['moon','moon'])
 c.run("page='gruplar';groupState.view='mate'")
 await c.run("groupsAct('groups-mate','earth')")
 assert.match(c.run('dlg.innerHTML'),/groups-mate-pick:earth/)
 await c.run("groupsAct('groups-mate-pick','earth')")
 assert.equal(c.run('ownMate()'),'earth')
 assert.match(c.run('groupsPage()'),/groups-mate:earth" class="chosen"/)
 c.run("openCompanion('earth')");assert.doesNotMatch(c.run('dlg.innerHTML'),/groups-mate-pick/)
 // The ranking kept in the room changes without a new read; a rebuilt one agrees with it.
 const seen=async id=>(await w.call('efe','get',{groupId:id})).members.find(row=>row.nickname==='Ada').companion
 const calls=w.roomOf(groupId).calls,builds=()=>calls.filter(path=>path==='/board').length,before=builds()
 assert.equal(await seen(groupId),'earth');assert.equal(builds(),before)
 w.roomOf(groupId).object.board=null
 assert.equal(await seen(groupId),'earth');assert.equal(builds(),before+1)
 const later=await w.group('cem');assert.equal((await w.call('uid-student-a','join',{groupId:later,nickname:'Ada'})).status,'member')
 assert.equal(await seen(later),'earth')
 // The cover shows it as well, before the first finished session of the day too.
 await w.call('uid-student-a','timer',{status:'studying',elapsed:60000,now:Date.now()})
 assert.deepEqual((await w.call('efe','list')).groups[0].studying.map(row=>row[2]),['earth'])
 assert.equal((await w.call('uid-student-a','list')).companion,'earth');assert.equal((await w.call('efe','list')).companion,'moon')
 for(const kind of ['pluto','',undefined,{}])assert.equal((await w.call('efe','companion',{kind})).http,400)
})
test('Satürn, Mars, Neptün ve Güneş de her saat gelişir, çalışmayanda ikiye ayrılır ve seçilebilir',async t=>{
 const c=await groupClient(t),{w}=c,rests=new Set()
 await w.group('uid-student-a',{nickname:'Ada'})
 for(const kind of JSON.parse(c.run('JSON.stringify(Object.keys(companions))'))){
  const looks=JSON.parse(c.run(`JSON.stringify(Array.from({length:9},(_,step)=>companions.${kind}.draw(step)))`)),rest=c.run(`companions.${kind}.rest()`)
  assert.equal(new Set(looks).size,9,kind);assert.ok(looks.every((view,step)=>!step||view.length>looks[step-1].length),kind)
  // Numbers are written without a space before a minus sign, so none may run into another.
  assert.doesNotMatch(looks.join()+rest,/NaN|undefined|null|Infinity|--|\[object/,kind)
  // The two halves turn away from each other around the foot of the planet.
  assert.match(rest,/rotate\(-7 0 30\).*rotate\(7 0 30\)/s,kind);rests.add(rest)
  // What the app offers is what the server accepts.
  assert.equal((await w.call('uid-student-a','companion',{kind})).http??200,200,kind)
  assert.equal((await w.call('uid-student-a','list')).companion,kind)
 }
 assert.equal(rests.size,6)
})
test('Üyenin sayfası kendi istatistik ekranıdır: hafta, ay, gün ve oturumlar; yönetim ayrı menüdedir',async t=>{
 const now=Date.parse('2026-12-23T17:00:00Z')
 t.mock.timers.enable({apis:['Date'],now})
 const c=await groupClient(t),groupId=await c.w.group('uid-student-a',{nickname:'Ada'});await c.w.join(groupId,'efe')
 c.w.DB.prepare('UPDATE group_members SET joined=joined-20*86400').run()
 await c.w.credit('efe',[[now-26*hour,now-25*hour]],{credit:{lesson:7,parts:[[now-26*hour,now-25*hour]]}})
 await c.w.credit('efe',[[now-5*hour,now-3*hour]])
 await c.w.call('efe','timer',{status:'studying',elapsed:hour,lesson:4,now})
 c.run(`{const Real=Date;Date=class extends Real{constructor(...parts){parts.length?super(...parts):super(${now})}static now(){return ${now}}}}`)
 c.run('history={state:null,pushState(state){this.state=state},replaceState(state){this.state=state},back(){}};location.hash="#gruplar";page="gruplar"')
 await c.run(`showGroup('${groupId}')`)
 const id=c.run('groupState.detail.members.find(row=>row.nickname==="efe").memberId')
 c.sent.length=0
 await c.run(`openGroupMember('${id}')`)
 assert.deepEqual([c.sent.length,c.sent[0].from,c.sent[0].to,c.run('history.state.member')],[1,'2026-12-21','2026-12-27',id])
 const page=()=>c.run('groupsPage()')
 // Two hours today, the running third one and an hour of yesterday.
 assert.match(page(),/<b class="group-today">03:00:00<\/b>/)
 assert.match(page(),/<strong>4 sa<\/strong><\/div>/)
 assert.match(page(),/<dd>Çalışıyor<\/dd>.*<dd>2 sa<\/dd>/s)
 assert.match(page(),/Şu an çalışıyor/)
 assert.doesNotMatch(page(),/del:session|data-act="(day|period|shift):|manual|groups-kick/)
 await c.run('groupsAct("groups-day","2026-12-22")')
 assert.match(page(),/22 Aralık Salı · 1 sa/)
 assert.doesNotMatch(page(),/Şu an çalışıyor/)
 // A month is one more question; going back to the week asks nothing.
 await c.run('groupsAct("groups-period","1")');await c.run('groupsAct("groups-period","0")')
 assert.deepEqual(c.sent.map(row=>row.from),['2026-12-21','2026-12-01'])
 c.run(`groupsAct('groups-person-menu','${id}')`)
 for(const act of ['groups-kick','groups-role','groups-transfer','groups-report','groups-block'])assert.ok(c.run('dlg.innerHTML').includes(act),act)
 // The step back is the room, without reading it again.
 c.run('history').state={group:groupId}
 for(const fn of c.events['window:popstate'])fn({state:{group:groupId}})
 assert.deepEqual([c.run('groupState.person'),c.run('groupState.view'),c.sent.length],[null,'detail',2])
 assert.match(page(),/group-crew-list/)
})
test('Grup o günün süresine göre dizilir, çalışan üye öne ayrıca alınmaz',async t=>{
 const c=await client(t)
 assert.equal(c.run('orderKey(groupOrder({members:[{memberId:"a",totals:[1000],status:"studying",live:{elapsed:500,seen:monoNow()}},{memberId:"b",totals:[9000],status:"idle"},{memberId:"c",blocked:true}]}))'),'b,a,c')
})
test('Üyeler sayılarına göre dizilir: dört kişi iki iki, sekizden sonra dört sütun',async t=>{
 const c=await client(t)
 assert.deepEqual(JSON.parse(c.run('JSON.stringify([1,2,3,4,5,6,7,8,9,40].map(crewColumns))')),[1,2,3,2,3,3,3,4,4,4])
})
test('Ortak tur odada yaşar: biri açar, diğerleri katılır, açan başlatır',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-23T09:00:00Z')})
 const w=await groupWorld(t),groupId=await w.group('ada');await w.join(groupId,'efe')
 const {socket}=await w.screen('efe',groupId),ada=(await w.member(groupId,'ada')).memberId,efe=(await w.member(groupId,'efe')).memberId
 const round=(uid,minutes,start)=>w.call(uid,'round',{groupId,minutes,start})
 assert.deepEqual([(await round('ada',10)).http,(await round('yabancı',25)).http],[400,403])
 assert.equal((await w.call('ada','get',{groupId})).round,null)
 w.log.length=0
 assert.deepEqual((await round('ada',50)).round,{by:ada,ms:3000000,left:1800000,members:[ada],waiting:true})
 assert.equal(w.log.some(sql=>/^(INSERT|UPDATE|DELETE)/.test(sql)),false)
 assert.deepEqual([socket.sent.at(-1).type,socket.sent.at(-1).round.by],['round',ada])
 t.mock.timers.tick(600000)
 // Another length opens no second round, and only the opener starts it.
 assert.deepEqual((await round('efe',25,true)).round,{by:ada,ms:3000000,left:1200000,members:[ada,efe],waiting:true})
 const started=(await round('ada',50,true)).round
 assert.deepEqual([started.waiting,started.left,started.members.length,started.by],[undefined,3000000,2,ada])
 assert.deepEqual((await w.call('efe','get',{groupId})).round,started)
 t.mock.timers.tick(50*60000)
 assert.equal((await w.call('ada','get',{groupId})).round,null)
 // The opener leaves: the next member can start. The last one closes it.
 await round('ada',25);await round('efe',25)
 assert.equal((await round('ada',0)).round.by,efe)
 assert.equal((await round('efe',25,true)).round.waiting,undefined)
 assert.equal((await round('efe',0)).round,null)
 // A round that nobody starts goes away after half an hour.
 await round('ada',25);t.mock.timers.tick(30*60000)
 assert.equal((await w.call('ada','get',{groupId})).round,null)
})
test('Ortak tur başlayınca katılanın kronometresi başlar, katılmayanınki başlamaz',async t=>{
 const c=await groupClient(t)
 c.run("groupsPresenceChanged=()=>{};page='gruplar';Object.assign(groupState,{view:'detail',id:'g',detail:{me:{memberId:'ben',role:'member'},members:[],total:2}})")
 const round=(members,waiting)=>c.run('applyRound({round:'+JSON.stringify({by:'ece',ms:1500000,left:1500000,members,...(waiting?{waiting}:{})})+'})')
 round(['ece'],true);round(['ece']);assert.equal(c.run('db.timer.start'),0)
 round(['ece','ben'],true);assert.equal(c.run('db.timer.start'),0)
 round(['ece','ben']);assert.ok(c.run('db.timer.start')>0)
 // The confirmation of the same start changes nothing.
 round(['ece','ben']);assert.ok(c.run('db.timer.start')>0)
})
test('Grup ekranı dolan saati ve biten turu istek göndermeden söyler',async t=>{
 const c=await groupClient(t)
 c.run(`main.querySelector=()=>null;page='gruplar'
  const row=(memberId,ms,status='studying')=>({memberId,nickname:memberId,role:'member',status,totals:[ms,ms,ms],live:status==='idle'?null:{elapsed:0,lesson:19,seen:monoNow()}})
  Object.assign(groupState,{view:'detail',id:'g',detail:{group:{id:'g',name:'G',days:[0,0,0,0,0,0,0]},me:{memberId:'ben',role:'member'},members:[row('ben',50*60000),row('Ece',2*hourMs-20)],total:2,studyingCount:2,round:{ms:1500000,left:1500000,members:['ben','Ece'],seen:monoNow()}}})
  Date.now=(real=>()=>real()+12*3600000)(Date.now)`)
 const line=()=>c.run('groupPulse()')
 assert.equal(line(),'')
 c.run('watchRoom(groupState.detail);groupState.detail.members[1].totals[0]+=60000;watchRoom(groupState.detail)')
 assert.match(line(),/Ece bugünkü 2\. saatini doldurdu.*groups-cheer:Ece:0/)
 c.run('groupState.detail.round.left=0;watchRoom(groupState.detail)')
 assert.match(line(),/25 dakikalık turu 2 kişi birlikte tamamladınız/)
 assert.equal(c.run('groupState.detail.round'),null)
 assert.equal(c.sent.length,0)
})
test('Çalışma günü 06.00’da başlar: gece çalışılan süre önceki güne yazılır',async t=>{
 const c=await client(t),at=(d,h,m=0)=>+new Date(2026,11,d,h,m)
 const parts=JSON.stringify([[at(24,23),at(25,2)],[at(25,5,30),at(25,6,30)]])
 assert.deepEqual(JSON.parse(c.run(`JSON.stringify(capture({parts:${parts},start:0}))`)).map(({d,ms,spans})=>[d,ms,spans]),
  [['2026-12-24',3.5*3600000,[[82800000,86400000],[0,7200000],[19800000,21600000]]],['2026-12-25',1800000,[[21600000,23400000]]]])
 // Deleting the session points the group at the same real hours.
 c.run("groupsPresenceChanged=()=>{};removeGroupCredit({id:'x',timerRun:'r',s:4,d:'2026-12-24',spans:[[82800000,86400000],[0,7200000]]})")
 assert.deepEqual(JSON.parse(c.run('JSON.stringify(groupStore("groupCredits",[])[0].parts)')),[[at(24,23),at(25,0)],[at(25,0),at(25,2)]])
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

test('Kaynak araması Türkçe, bölüm, ders ve durum filtrelerini kayıtları değiştirmeden birleştirir',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.books=[{s:0,name:'Orijinal',n:2,total:49,outline:[{chapter:'Temel',name:'Eşitsizlikler'}]},{s:1,name:'Kamp',n:3,total:3}]
 const findBooks=(q,s='',state='')=>libraryHits(db.books,q,s,state)`)
 const before=c.run('JSON.stringify(db.books)')
 assert.equal(c.run("findBooks('orijinal temel esitsizlik','0','active')[0].x.name"),'Eşitsizlikler')
 assert.equal(c.run("findBooks(subjects[0],'0').length"),1)
 assert.equal(c.run("findBooks('','1','done')[0].b.name"),'Kamp')
 assert.equal(c.run("findBooks('kamp','0').length"),0)
 assert.equal(c.run('JSON.stringify(db.books)'),before)
})
test('Belirli günlerde rutin, son günü içerir ve geçmiş ilerlemeyi korur',async t=>{
 const c=await client(t)
 c.run(`db=seed();const rule={id:id(),s:0,src:'',name:'',min:0,d:'2027-01-04',repeat:'week',routine:true,days:[0,2,4],until:'2027-01-08'}
 db.tasks=[rule]`)
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run('Array.from({length:9},(_,i)=>routineDays(add(rule.d,i-1)).length).join("")'),'010101000')
 c.run("db.tasks.push({...routineDay(rule,rule.d),done:true});rule.days=[4]")
 assert.equal(c.run('routineDays(rule.d)[0].done'),true)
 assert.equal(c.run('valid(db)'),true)
 assert.equal(c.run('rule.days=[7];valid(db)'),false)
})
test('İki cihaz rutin tarihlerini parçalamaz, ayrı açıklama değişikliğini saklar',async t=>{
 const c=await client(t)
 c.run(`const r={id:id(),routine:true,repeat:'week',days:[1],d:'2027-01-01',description:'',until:null}
 const merged=mergeTask(r,{...r,d:'2027-02-01',description:'Paragraf'},{...r,days:[4],until:'2027-01-15'})`)
 assert.equal(c.run('merged.d'), '2027-01-01')
 assert.equal(c.run('merged.until'),'2027-01-15')
 assert.equal(c.run('merged.days.join()'),'4')
 assert.equal(c.run('merged.description'),'Paragraf')
})
test('Kaynak dağılımı çoklu oturumu bir kez sayar, kaynaksız süreyi ayırır ve üyeye özel bilgi taşımaz',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.sessions=[{d:now(),ms:7200000,sources:[{s:0,ms:2400000,bookId:'a',src:'Özel <A>',worked:[]},{s:0,ms:4800000,bookId:'b',src:'B',worked:[]}]},{s:0,d:now(),ms:60000}]`)
 assert.equal(c.run("sourceDurations(db.sessions).map(x=>x.ms).join()"),'4800000,2400000,60000')
 assert.match(c.run('stats()'),/Özel &lt;A&gt;/)
 assert.match(c.run('stats()'),/Kaynak belirtilmemiş/)
 assert.doesNotMatch(c.run("studyStats({data:dailyData(),sessions:[],period:0,own:false})"),/Kaynak dağılımı|Özel|Süre ekle|Deneme gelişimi/)
})
test('İstatistikte denemeler yalnız seçilen dönemde aynı tür içinde karşılaştırılır',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.track='EA';db.tests=[1,2,3,4].map((n,i)=>({id:id(),name:'Deneme',d:add(now(),i-3),type:'TYT',rows:exams.TYT.map((_,j)=>[j?0:n,0])}))`)
 const html=c.run('periodExams(add(now(),-2),now())')
 assert.match(html,/Son 3 ort. 3 · En iyi 4/)
 assert.match(html,/4 net/)
 assert.equal(c.run('periodExams(add(now(),1),add(now(),2))'),'')
 assert.doesNotMatch(c.run("studyStats({data:new Map(),sessions:[],period:0,own:false})"),/Deneme gelişimi|Süre ekle/)
})
test('OBP yazarken bekler, alandan çıkınca uyarır ve düzeltilince temizler',async t=>{
 const c=await client(t)
 c.run(`const input={value:'600',setAttribute(k,v){this[k]=v}},placed={closest(){return {}}},hint={classList:{toggle(){}}}
 bindObp({elements:{obp:input,placed},querySelector:()=>hint,addEventListener(){}})`)
 assert.equal(c.run("input['aria-invalid']"),'false')
 assert.equal(c.run("input.onblur();input['aria-invalid']"),'true')
 assert.equal(c.run("input.value='87,4';input.oninput();input['aria-invalid']"),'false')
 assert.match(c.run('hint.textContent'),/437/)
})
test('Yerel açılış gerçek çevrimdışı durumunu ve bekleyen yazma hatasını maskelemez',async t=>{
 const c=await client(t)
 c.run('db=seed();offlineOnly=true')
 assert.equal(c.run('syncStatus()'),'Cihazdaki kayıt')
 assert.equal(c.run('navigator.onLine=false;syncStatus()'),'Çevrimdışı')
 assert.match(c.run("navigator.onLine=true;dirty=true;syncProblem='Kaydedilemedi';syncStatus()"),/Kaydedilemedi/)
})
test('Süre tekerinde oklar, sınırlar ve sesli değer tutarlıdır',async t=>{
 const c=await client(t)
 c.run(`const makeColumn=()=>({setAttribute(k,v){this[k]=v},querySelector(){return null},firstElementChild:{offsetHeight:40},
 children:Array.from({length:60},()=>({classList:{add(){}}}))})
 const cols=[makeColumn(),makeColumn()]
 let minutes=0
 const roll=bindWheels({querySelectorAll:()=>cols},v=>minutes=v)
 const press=key=>cols[1].onkeydown({key,preventDefault(){}})
 roll.set(6);press('ArrowDown');press('ArrowDown')`)
 assert.equal(c.run('minutes'),4)
 assert.equal(c.run("cols[1]['aria-valuetext']"),'4 dakika')
 assert.equal(c.run("press('ArrowUp');minutes"),5)
 assert.equal(c.run("press('End');press('ArrowUp');minutes"),59)
 assert.equal(c.run("press('Home');press('ArrowDown');minutes"),0)
})

test('Deneme kaynağı yalnız Deneme birimini listeler, elle yazılan adı ve ilerlemeyi korur',async t=>{
 const c=await client(t)
 c.run(`db=seed();db.books=[{id:'x',s:0,unit:'test',name:'Deneme kitabı'},{id:'y',s:1,unit:'video',name:'Kamp'}]`)
 assert.equal(c.run('examBookPicker({})'),'')
 c.run(`db.books.push({id:'a',s:0,unit:'deneme',name:'Orijinal <A>',n:4,total:25},{id:'b',s:1,unit:'deneme',name:'B',n:0,total:5})`)
 const html=c.run("examBookPicker({},'a')")
 assert.doesNotMatch(html,/Deneme kitabı|Kamp/)
 assert.match(html,/value="a" selected>Orijinal &lt;A&gt;/)
 assert.match(html,/value="b"/)
 const before=c.run('JSON.stringify(db.books)')
 c.run(`const pick={value:''},titleInput={value:''};bindExamBook(pick,titleInput,{});pick.value='a';pick.onchange()`)
 assert.equal(c.run('titleInput.value'),'Orijinal <A>')
 assert.equal(c.run("titleInput.value='1. deneme';pick.value='b';pick.onchange();titleInput.value"),'1. deneme')
 assert.equal(c.run("examBookLink('x',{})"),null)
 assert.equal(c.run("examBookLink('a',{}).src"),'Orijinal <A>')
 assert.equal(c.run('JSON.stringify(db.books)'),before)
})
test('Deneme kaynağı düzenlemede ve eşitlemede korunur, silinen kaynağın eski adı okunur',async t=>{
 const c=await client(t)
 c.run(`db=seed();const oldExam={id:id(),name:'Sonuç 1',d:now(),type:'TYT',rows:schema({type:'TYT'}).map(()=>[1,0]),weak:'',bookId:'a',src:'Eski kitap'}
 db.tests=[oldExam]`)
 assert.equal(c.run('valid(db)'),true)
 assert.match(c.run('examBookNote(oldExam)'),/Eski kitap/)
 assert.equal(c.run("examBookLink('a',oldExam).src"),'Eski kitap')
 assert.equal(c.run("examBookLink('',oldExam).bookId"),'')
 c.run(`const synced=mergeTest(oldExam,{...oldExam,bookId:'b',src:'Yeni kitap'},{...oldExam,name:'Cihaz 2'})`)
 assert.equal(c.run("synced.bookId+' '+synced.src+' '+synced.name"),'b Yeni kitap Cihaz 2')
})
