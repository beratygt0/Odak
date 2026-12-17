import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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
   const query=db.prepare(sql)
   return {bind:(...args)=>({first:()=>query.get(...args),run:()=>({meta:query.run(...args)})}),first:()=>query.get()}
  }
 }
}

const source=readFileSync(new URL('./_worker.js',import.meta.url),'utf8').replace('async function apiHandler','export async function apiHandler'); const {apiHandler}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const host='https://example.test'
function fixture(t){
 const DB=localDB(':memory:')
 t.after(()=>DB.close())
 const env={DB,ALLOW_TRANSFER:'true'}
 const key='a'.repeat(64)
 const call=(payload,headers={},send)=>apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{'x-odak-key':key,'content-type':'application/json',...headers},body:JSON.stringify(payload)}),env,send)
 return {env,call}
}
test('İlk kayıt, farklı hesaplar, eşzamanlı güncelleme, silme',async t=>{
 const {call}=fixture(t)
 const save={action:'save',revision:0,content:'B'.repeat(64)}
 const read={action:'read'},remove={action:'remove',revision:1}
 assert.equal((await call(read)).status,404)
 assert.equal((await call(save)).status,200)
 assert.equal((await call(read,{'x-odak-key':'b'.repeat(64)})).status,404)
 assert.equal((await call(save)).status,409)
 assert.deepEqual(await (await call(read)).json(),{content:save.content,revision:1})
 const updates=await Promise.all([1,2].map(()=>call({...save,revision:1})))
 assert.deepEqual(updates.map(r=>r.status).sort(),[200,409])
 assert.equal((await call(remove)).status,409)
 assert.equal((await call({...remove,revision:2})).status,200)
 assert.equal((await call(read)).status,404)
})
test('Farklı köken, eksik anahtar, düz metin ve boyut sınırı',async t=>{
 const {call}=fixture(t)
 for(const h of [{origin:'https://other.test'},{'sec-fetch-site':'cross-site'},{'x-odak-key':'x'}])
  assert.equal((await call({action:'read'},h)).status,403)
 assert.equal((await call({action:'save',revision:0,content:'{}'})).status,400)
 assert.equal((await call({action:'save',revision:0,content:'A'.repeat(960000)})).status,413)
})
test('Taşıma kapatılabilir. Eski sunucudan bozuk veri alınamaz',async t=>{
 const {env,call}=fixture(t)
 const req={action:'transfer'}
 assert.equal((await call(req,{},()=>Response.json({content:'?',revision:1}))).status,502)
 env.ALLOW_TRANSFER='false'
 assert.equal((await call(req)).status,410)
 assert.equal((await call({action:'read'})).status,404)
})
function client(t){
 const {env}=fixture(t)
 let previous,readCount=0
 const send=(url,init)=>{
  assert.equal(new URL(url).hostname,'odak-ders-takibi.bronzypastry64.chatgpt.site')
  assert.equal(init.redirect,'error')
  assert.deepEqual(JSON.parse(init.body),{action:'read',revision:0})
  readCount++
  return Response.json({revision:8,content:previous})
 }
 const fetch=(path,init)=>apiHandler(new Request(host+path,init),env,send)
 const node={classList:{toggle(){}},dataset:{},style:{setProperty(){}},setAttribute(){},addEventListener(){}}
 const context=vm.createContext({crypto,TextEncoder,TextDecoder,atob,btoa,AbortSignal,fetch,console,
  document:{...node,documentElement:node,body:node,querySelector:()=>node,querySelectorAll:()=>[]},
  window:node,setInterval(){},setTimeout(){},clearTimeout(){},location:{hash:''}})
 const asset=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8')
 for(const [,name] of asset('index.html').matchAll(/<script src="\/([\w.]+)\?/g))
  vm.runInContext(asset(name),context,{filename:name})
 return {run:s=>vm.runInContext(s,context),set(content){previous=content},calls:()=>readCount}
}
test('Gerçek istemci kodu ile şifreli geçiş ve tekrar taşıma koruması',async t=>{
 const c=client(t)
 await c.run('derive(hex(bytes(16)))')
 const data=c.run('seed()')
 data.sessions.push({id:crypto.randomUUID(),s:1,d:'2026-12-15',ms:3600000})
 const encrypted=await c.run('seal('+JSON.stringify(JSON.stringify(data))+')')
 c.set(encrypted)
 const {next,remote}=await c.run('migrateAccount()')
 assert.equal(next.sessions[0].ms,3600000)
 assert.notEqual(remote.content,encrypted)
 assert.equal(remote.revision,1)
 assert.equal((await c.run('api("read").then(r=>unlock(r.content))')).sessions[0].id,data.sessions[0].id)
 await assert.rejects(c.run('migrateAccount()'),{status:409})
 assert.equal(c.calls(),1)
})
test('Açık oturum ve bozuk şifreli kayıtlar boş hesaba yazılmaz',async t=>{
 const c=client(t)
 await c.run('derive(hex(bytes(16)))')
 c.set(await c.run('seal(JSON.stringify({...seed(),timer:{start:1,s:0,parts:[]}}))'))
 await assert.rejects(c.run('migrateAccount()'),/kronometreyi/)
 c.set('A'.repeat(64))
 await assert.rejects(c.run('migrateAccount()'),/şifresi/)
 await assert.rejects(c.run('api("read")'),{status:404})
})

