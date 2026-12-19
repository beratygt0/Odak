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
 const env={DB,FIREBASE_PROJECT_ID:'odak-test-proj',ODAK_DATA_SECRET:'test-secret-pepper-for-hmac-256-key-derivation'}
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
test('Eski hesap aktarımı kapalı; eski sunucuya istek çıkmaz',async t=>{
 const {call}=fixture(t)
 assert.equal((await call({action:'transfer'})).status,410)
 assert.equal((await call({action:'read'})).status,404)
})
function client(t){
 const {env}=fixture(t)
 let previous,readCount=0,fetchRequest,fetchCount=0,intervals=[],fetchImpl
 fetchImpl=(path,init)=>apiHandler(new Request(host+path,init),env)
 const fetch=(path,init)=>{fetchRequest={path,init};fetchCount++;return fetchImpl(path,init)}
 const node={classList:{toggle(){}},dataset:{},style:{setProperty(){}},setAttribute(){},addEventListener(){},close(){},showModal(){},select(){},scrollIntoView(){},querySelector(){return node},querySelectorAll(){return []}}
 const events={}
 const listen=target=>({...node,addEventListener:(name,fn)=>{(events[target+':'+name]||=[]).push(fn)}})
 const documentNode=listen('document'),windowNode=listen('window')
 documentNode.hidden=false
 const document={...documentNode,documentElement:node,body:node,readyState:'loading',querySelector:()=>node,querySelectorAll:()=>[]}
 const context=vm.createContext({crypto,TextEncoder,TextDecoder,atob,btoa,AbortSignal,fetch,console,
  document,
  window:windowNode,localStorage:{removeItem(){},setItem(){},getItem(){return null}},confirm:()=>true,
  setInterval(fn,ms){intervals.push({fn,ms})},setTimeout,clearTimeout,location:{hash:''}})
 const asset=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8')
 for(const [,name] of asset('index.html').matchAll(/<script src="\/([\w.-]+)\?/g))
  vm.runInContext(asset(name),context,{filename:name})
 return {run:s=>vm.runInContext(s,context),set(content){previous=content},calls:()=>readCount,
  intervals,events,document,lastFetch:()=>fetchRequest,fetchCount:()=>fetchCount,setFetch(fn){fetchImpl=fn}}
}
test('Gerçek istemci koduyla şifreli kayıt ve okuma',async t=>{
 const c=client(t)
 await c.run('derive(hex(bytes(16)))')
 const data=c.run('seed()')
 data.sessions.push({id:crypto.randomUUID(),s:1,d:'2026-12-15',ms:3600000})
 data.timer={s:1,start:Date.now()-60000,parts:[]}
 const encrypted=await c.run('seal('+JSON.stringify(JSON.stringify(data))+')')
 const saved=await c.run('api("save",'+JSON.stringify(encrypted)+',0)')
 assert.equal(saved.revision,1)
 assert.equal((await c.run('api("read").then(r=>unlock(r.content))')).sessions[0].id,data.sessions[0].id)
 assert.equal((await c.run('api("read").then(r=>unlock(r.content)).then(upgrade)')).timer.start,data.timer.start)
 assert.equal(c.run('typeof migrateAccount'),'undefined')
})
test('Yanlış şifreli kayıt çözülemez ve yeni kayıt oluşturmaz',async t=>{
 const c=client(t)
 await c.run('derive(hex(bytes(16)))')
 await assert.rejects(c.run('unlock("'+ 'A'.repeat(64)+'")'))
 await assert.rejects(c.run('api("read")'),{status:404})
})
test('Senkronizasyon 5 dakikada bir yoklar, engelleri gözetir ve anlık tetikleyicileri korur',async t=>{
 const c=client(t)
 const syncInterval=c.intervals.find(x=>x.ms!==1000)
 assert.ok(syncInterval)
 assert.equal(syncInterval.ms,300000)
 await c.run('derive(hex(bytes(16)))')
 await c.run('db={track:""}; revision=8; dlg.open=false')
 c.setFetch(async(_path,init)=>JSON.parse(init.body).action==='save'
  ?Response.json({revision:9}):Response.json({revision:8,content:'unchanged'}))
 await syncInterval.fn()
 await new Promise(resolve=>setTimeout(resolve,0))
 assert.equal(JSON.parse(c.lastFetch().init.body).action,'read')
 assert.equal(c.fetchCount(),1)

 c.document.hidden=true
 await syncInterval.fn()
 await new Promise(resolve=>setTimeout(resolve,0))
 assert.equal(c.fetchCount(),1)
 c.document.hidden=false
 await c.run('dlg.open=true')
 await syncInterval.fn()
 await new Promise(resolve=>setTimeout(resolve,0))
 await c.run('dlg.open=false; dirty=true')
 await syncInterval.fn()
 await new Promise(resolve=>setTimeout(resolve,0))
 assert.equal(JSON.parse(c.lastFetch().init.body).action,'save')
 assert.equal(c.fetchCount(),2)
 await c.run('dirty=false; writing=true')
 await syncInterval.fn()
 await new Promise(resolve=>setTimeout(resolve,0))
 assert.equal(c.fetchCount(),2)
 await c.run('writing=false')

 await c.events['window:online'][0]()
 assert.equal(JSON.parse(c.lastFetch().init.body).action,'read')
 assert.equal(c.fetchCount(),3)
 await c.events['document:visibilitychange'][0]()
 assert.equal(JSON.parse(c.lastFetch().init.body).action,'read')
 assert.equal(c.fetchCount(),4)
})
test('409 çakışmasında yazma kirli kalır, otomatik üzerine yazılmaz',async t=>{
 const c=client(t)
 await c.run('derive(hex(bytes(16)))')
 await c.run('db={v:3}; revision=4; dirty=true; conflict=false')
 let writes=0
 c.setFetch(async(_path,init)=>{
  writes++
  assert.equal(JSON.parse(init.body).action,'save')
  return Response.json({}, {status:409})
 })
 await c.run('push()')
 assert.equal(writes,1)
 assert.equal(c.run('dirty'),true)
 assert.equal(c.run('conflict'),true)
 await c.run('push()')
 assert.equal(writes,1)
})
test('Çakışma yerel değişikliği korur ve yeni istek başlatmaz',t=>{
 const c=client(t)
 c.run(`db={marker:'local'}; dirty=true; conflict=true`)
 c.run('cloud()')
 assert.equal(c.run('db.marker'),'local')
 assert.equal(c.run('dirty'),true)
 assert.equal(c.run('conflict'),true)
 assert.equal(c.fetchCount(),0)
})
test('İstemci ağ ve hesap hatalarını Türkçe eşler',async t=>{
 const c=client(t)
 await c.run('derive(hex(bytes(16)))')
 await assert.rejects(c.run('api("read")'),/Bu giriş koduyla bir hesap bulunamadı/)
 c.setFetch(async()=>{throw new TypeError('Failed to fetch')})
 await assert.rejects(c.run('api("read")'),/Odak sunucusuna bağlanılamadı/)
 assert.equal(c.run('dirty'),false)
})
test('Manuel yedek aktarımı ve arşiv kurtarma arayüzü kaldırıldı',t=>{
 const c=client(t)
 assert.equal(c.run('typeof restore'),'undefined')
 assert.equal(c.run('typeof archiveOptions'),'undefined')
 assert.equal(c.run('typeof restoreSelected'),'undefined')
 assert.equal(c.run('typeof backup'),'undefined')
 const profile=readFileSync(new URL('./profile.js',import.meta.url),'utf8')
 assert.doesNotMatch(profile,/Veri yedeği|Yedek indir|Yedek yükle|Eski başlangıç verileri/)
})
test('Silinen hesap oturumu temizlenir ve zamanlayıcı tekrar oluşturmaz',async t=>{
 const c=client(t)
 const secret='0123456789abcdef0123456789abcdef'
 await c.run(`derive('${secret}')`)
 let exists=false
 c.setFetch(async(_path,init)=>{
  const action=JSON.parse(init.body).action
  if(action==='save'){exists=true;return Response.json({revision:1})}
  if(action==='remove'){exists=false;return Response.json({})}
  return exists?Response.json({revision:1,content:'sealed'}):Response.json({}, {status:404})
 })
 await c.run(`(async()=>{db=seed(); code='${secret}'; await api('save',await seal(JSON.stringify(db)),0).then(r=>revision=r.revision)})()`)
 await c.run('(async()=>{await api("remove"); logout()})()')
 assert.equal(c.run('db'),null)
 assert.equal(c.run('code'),'')
 assert.equal(c.run('auth'),'')
 const before=c.fetchCount()
 for(const timer of c.intervals)await timer.fn()
 await c.events['window:online'][0]()
 await c.events['document:visibilitychange'][0]()
 assert.equal(c.fetchCount(),before)
 assert.equal(exists,false)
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
 const context=vm.createContext({self,caches,fetch,URL,Promise,Request,Response})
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
 assert.equal(await (await navigation).text(),'shell')
 const offline=serviceWorker(t,{offline:true})
 let offlineInstall
 offline.listeners.install({waitUntil(p){offlineInstall=p}})
 await offlineInstall
 let fallback
 offline.listeners.fetch({request:{method:'GET',url:host+'/',mode:'navigate'},respondWith(p){fallback=p}})
 assert.equal(await (await fallback).text(),'shell')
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
function pwaClient({ua='iPhone',standalone=false}={}){
 const events={},nodes=new Map(),attributes=new Map(),storage=new Map(),reloads=[]
 const makeNode=name=>{
  if(nodes.has(name))return nodes.get(name)
  const node={innerHTML:'',hidden:false,disabled:false,onclick:null,children:[],
   setAttribute:(key,value)=>attributes.set(name+':'+key,value),
   removeAttribute:key=>attributes.delete(name+':'+key),
   querySelector:selector=>makeNode(name+' '+selector)}
  nodes.set(name,node);return node
 }
 const gate=makeNode('#gate'),notice=makeNode('#pwa-update')
 const document={readyState:'loading',querySelector:selector=>selector==='#gate'?gate:selector==='#pwa-update'?notice:selector==='.install-screen'&&gate.innerHTML.includes('install-screen')?gate:null,
  addEventListener:(name,fn)=>{events['document:'+name]=fn}}
 const window={__messages:[],addEventListener:(name,fn)=>{events['window:'+name]=fn}}
 const context=vm.createContext({document,window,navigator:{userAgent:ua,platform:'iPhone',maxTouchPoints:5,standalone:false},
  matchMedia:()=>({matches:standalone}),sessionStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
  isSecureContext:false,location:{reload(){reloads.push(true)}},setTimeout,clearTimeout,URL})
 vm.runInContext(readFileSync(new URL('./pwa.js',import.meta.url),'utf8'),context)
 return {run:source=>vm.runInContext(source,context),events,gate,notice,nodes,storage,reloads,window}
}
test('Kurulum ekranı mobilde görünür, oturum tercihini saklar ve standalone’da gizlenir',async t=>{
 const p=pwaClient()
 assert.equal(p.run('maybeShowInstallScreen(()=>{})'),true)
 assert.match(p.gate.innerHTML,/Odak hep yanında\./)
 assert.match(p.gate.innerHTML,/Paylaş/)
 assert.match(p.gate.innerHTML,/Ana Ekrana Ekle/)
 p.run(`sessionStorage.setItem('odak-install-dismissed','1')`)
 assert.equal(p.run('maybeShowInstallScreen(()=>{})'),false)
 assert.equal(pwaClient().run('maybeShowInstallScreen(()=>{})'),true)
 const installed=pwaClient({standalone:true})
 assert.equal(installed.run('maybeShowInstallScreen(()=>{})'),false)
})
test('Android kurulum olayı doğrudan yükleme düğmesini sunar',async t=>{
 const p=pwaClient({ua:'Android'})
 let prompted=false
 p.run('maybeShowInstallScreen(()=>window.continued=true)')
 p.events['window:beforeinstallprompt']({preventDefault(){},async prompt(){prompted=true},userChoice:Promise.resolve({outcome:'accepted'})})
 assert.match(p.gate.innerHTML,/id="installAction" class="primary" type="button" >Ana ekrana yükle/)
 await p.nodes.get('#gate #installAction').onclick()
 assert.equal(prompted,true)
 assert.equal(p.storage.get('odak-install-dismissed'),'1')
 assert.equal(p.window.continued,true)
})
test('Güncelleme açık ders oturumunda bekler, oturum bitince kullanıcı eylemi ister',async t=>{
 const p=pwaClient()
 p.run('let studyBusy=true; function active(){return studyBusy}; waitingWorker={postMessage:m=>window.__messages.push(m)}; renderUpdateNotice()')
 assert.match(p.notice.innerHTML,/Oturumu bitirince güncelle/)
 assert.match(p.notice.innerHTML,/disabled/)
 p.run('studyBusy=false; pwaTimerStateChanged()')
 assert.match(p.notice.innerHTML,/Güncelle ve yeniden aç/)
 await p.nodes.get('#pwa-update button').onclick()
 assert.equal(p.window.__messages.length,1)
 assert.equal(p.window.__messages[0].type,'SKIP_WAITING')
})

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
 return {iss:'https://securetoken.google.com/odak-test-proj',aud:'odak-test-proj',sub:uid,iat:now-10,auth_time:now-10,exp:now+3600,email_verified:true,email:uid+'@example.test',...overrides}
}
test('Firebase RS256 token doğrulama, kullanıcı izolasyonu ve şifreleme anahtarı',async t=>{
 const {env}=fixture(t)
 const {jwks,sign}=await makeJwtSigner()
 const bearerCall=(token,payload)=>apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload)}),env,{jwks})
 const tokenA=await sign(baseClaims('uid-student-a'))
 const tokenB=await sign(baseClaims('uid-student-b'))

 // Health reports firebaseAuth readiness without leaking secrets
 const health=await (await apiHandler(new Request(host+'/api/health'),env)).json()
 assert.equal(health.ready,true)
 assert.equal(health.firebaseAuth,true)
 assert.equal(health.transfer,false)
 assert.equal('FIREBASE_PROJECT_ID' in health,false)

 // Deterministic per-user key, distinct across users
 const keyA1=await (await bearerCall(tokenA,{action:'key'})).json()
 const keyA2=await (await bearerCall(tokenA,{action:'key'})).json()
 const keyB=await (await bearerCall(tokenB,{action:'key'})).json()
 assert.match(keyA1.key,/^[0-9a-f]{64}$/)
 assert.equal(keyA1.key,keyA2.key)
 assert.notEqual(keyA1.key,keyB.key)

 // User A saves data; User B cannot read or delete User A's row
 const ct='C'.repeat(64)
 assert.equal((await bearerCall(tokenA,{action:'save',revision:0,content:ct})).status,200)
 assert.equal((await bearerCall(tokenA,{action:'read'})).status,200)
 assert.equal((await bearerCall(tokenB,{action:'read'})).status,404)
 assert.equal((await bearerCall(tokenB,{action:'remove',revision:1})).status,409)

 // Legacy key cannot request Firebase data key and is isolated from Firebase row
 const legacyKeyRes=await apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{'x-odak-key':'a'.repeat(64),'content-type':'application/json'},body:JSON.stringify({action:'key'})}),env)
 assert.equal(legacyKeyRes.status,403)
 const legacyRead=await apiHandler(new Request(host+'/api/cloud',{method:'POST',headers:{'x-odak-key':'a'.repeat(64),'content-type':'application/json'},body:JSON.stringify({action:'read'})}),env)
 assert.equal(legacyRead.status,404)

 // User A can delete own row
 assert.equal((await bearerCall(tokenA,{action:'remove',revision:1})).status,200)
 assert.equal((await bearerCall(tokenA,{action:'read'})).status,404)
})
test('Firebase token hata senaryoları: doğrulanmamış e-posta, süre dolumu, yanlış aud/iss, bozuk imza, eksik env',async t=>{
 const {env}=fixture(t)
 const {jwks,sign}=await makeJwtSigner()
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

 // Missing FIREBASE_PROJECT_ID -> 503
 const noProject=await bearerCall(valid,{action:'read'},{DB:env.DB})
 assert.equal(noProject.status,503)
 assert.equal((await noProject.json()).error,'firebase_not_configured')

 // Missing ODAK_DATA_SECRET on key action -> 503
 const noSecret=await bearerCall(valid,{action:'key'},{DB:env.DB,FIREBASE_PROJECT_ID:env.FIREBASE_PROJECT_ID})
 assert.equal(noSecret.status,503)
 assert.equal((await noSecret.json()).error,'data_secret_not_configured')
})
test('Firebase istemci yapılandırması ve Türkçe hata eşlemeleri',t=>{
 const c=client(t)
 assert.equal(c.run('isFirebaseConfigured()'),true)
 c.run("OD_FIREBASE_CONFIG.apiKey = ''")
 assert.equal(c.run('isFirebaseConfigured()'),false)
 assert.equal(c.run('authErrorMessage({code:"auth/wrong-password"})'),'E-posta veya şifre hatalı.')
 assert.equal(c.run('authErrorMessage({code:"auth/email-already-in-use"})'),'Bu e-posta adresi zaten kayıtlı. Giriş yapmayı dene.')
 assert.equal(c.run('authErrorMessage({code:"auth/weak-password"})'),'Şifren en az 6 karakter olmalı.')
 assert.equal(c.run('authErrorMessage({code:"auth/requires-recent-login"})'),'Güvenlik için hesabını silmeden önce çıkış yapıp yeniden giriş yapman gerekiyor.')
})

