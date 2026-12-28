import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext,Script} from 'node:vm'
import './build.mjs'
import {pages,site} from './pages.mjs'

const dist=new URL('./dist/',import.meta.url)
const read=file=>readFileSync(new URL(file,dist),'utf8')
const html=read('index.html'),worker=read('service-worker.js')
const links=[...html.matchAll(/(?:src|href)="\/(odak\.(?:js|css))\?v=(\w+)"/g)]
test('Yayın paketinde yalnız uygulama varlıkları ve Pages çalışma dosyaları bulunur',()=>{
 const allowed=['gizlilik.html','index.html','odak-shell.bin','404.html','_headers','_worker.js','_routes.json','manifest.webmanifest','service-worker.js','odak.js','odak.css','icon.svg','mars.svg','neptune.svg','night.svg','odak-pwa.svg','odak-180.png','odak-192.png','odak-512.png','odak-maskable-512.png','robots.txt','sitemap.xml','paylas.jpg','gece.webp','pages.js',...pages.map(page=>page.path+'.html')]
 assert.deepEqual(readdirSync(dist).sort(),allowed.sort())
 assert.equal(links.length,2)
 assert.equal(html.match(/<script\b(?! type="application\/ld\+json")/g)?.length,1)
 assert.match(html,/<meta name="description" content="[^"]+"/)
 assert.doesNotMatch(html+read('odak.js')+read('odak.css')+worker,/Cihazda saklama kullanılamıyor|id="warn"|#warn\b|sourceMappingURL|\/_(?:worker\.js|headers|routes\.json)|\/sessions\.js/)
 assert.doesNotThrow(()=>new Script(read('odak.js')))
 assert.match(read('odak.js'),/Cihaza kaydedilemedi/)
 for(const [,name,version] of links)assert.equal(createHash('sha256').update(read(name)).digest('hex').slice(0,16),version)
})
test('Gizlilik bilgisi hesap açmadan okunur ve hesap menüsünden erişilir',()=>{
 const notice=read('gizlilik.html')
 assert.match(notice,/KVKK/)
 assert.match(notice,/Açık ve onaylı gruplarda/)
 assert.doesNotMatch(notice,/<script/i)
 assert.match(html,/href="\/gizlilik"/)
 assert.match(read('odak.js'),/href="\/gizlilik"/)
})
test('Stil dosyası gecikirse boş sayfa yerine açılış ekranı görünür',()=>{
 const [head,body]=html.split('<body>')
 assert.doesNotMatch(head,/rel="stylesheet"/)
 assert.match(head,/<style>[^<]*\[hidden\]\{display:none!important\}/)
 assert.ok(body.indexOf('id="startup"')<body.indexOf('href="/odak.css'))
 assert.ok(body.indexOf('href="/odak.css')<body.indexOf('id="inside"'))
})
test('Arama motorları iki adreste de hubblestudy.com.tr adresini asıl adres olarak görür',()=>{
 const home='https://hubblestudy.com.tr/'
 assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)[1],home)
 assert.equal(html.match(/property="og:url" content="([^"]+)"/)[1],home)
 assert.equal(html.match(/property="og:image" content="([^"]+)"/)[1],home+'paylas.jpg')
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])
 assert.deepEqual(data['@graph'].map(x=>[x['@type'],x.name,x.url]),[['WebSite','Hubble',home],['WebApplication','Hubble',home]])
 assert.match(read('robots.txt'),/^Sitemap: https:\/\/hubblestudy\.com\.tr\/sitemap\.xml$/m)
 assert.doesNotMatch(read('robots.txt'),/^Disallow: \/$/m)
 for(const [,url] of read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g))assert.ok(url.startsWith(home))
})
test('Herkese açık sayfalar kendi adresini, başlığını ve metnini taşır; uygulama önbelleğine girmez',()=>{
 const locations=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
 assert.deepEqual(locations,[site,...pages.map(page=>site+page.path)])
 for(const field of ['title','description'])assert.equal(new Set(pages.map(page=>page[field])).size,pages.length)
 for(const page of pages){
  const body=read(page.path+'.html')
  assert.equal(body.match(/<link rel="canonical" href="([^"]+)">/)[1],site+page.path)
  assert.equal(body.match(/<h1\b/g).length,1)
  assert.match(body,/Tamamen ücretsiz/)
  assert.doesNotMatch(body,/undefined|NaN|\[object/)
  // The content policy refuses inline scripts, and every local link must exist.
  assert.doesNotMatch(body,/<script(?![^>]*\bsrc=)/)
  for(const [,path] of body.matchAll(/(?:href|src)="\/([^"?]*)[^"]*"/g))if(path)assert.ok(readdirSync(dist).includes(/\./.test(path)?path:path+'.html'),path)
  assert.ok(!worker.includes(page.path))
 }
 assert.doesNotMatch(worker,/pages\.js|gece/)
 assert.doesNotThrow(()=>new Script(read('pages.js')))
 const net=read('net-hesaplama.html').split('<form ').slice(1).map(form=>[...form.matchAll(/data-max="(\d+)"/g)].reduce((sum,m)=>sum+ +m[1],0))
 assert.deepEqual(net,[120,80,80,80,80])
})
test('Yayındaki çevrimdışı önbellek küçültülmüş dosyaların gerçek içerikleriyle eşleşir',async()=>{
 const listeners={},origin='https://odak-yks.pages.dev'
 let install,stored,release
 const self={location:{origin},addEventListener:(k,fn)=>listeners[k]=fn}
 const caches={open:async name=>{release=name;return {addAll:requests=>{stored=requests}}}}
 runInNewContext(worker,{self,caches,URL,Request})
 listeners.install({waitUntil:p=>install=p})
 await install
 assert.equal(release,html.match(/name="odak-release" content="([^"]+)"/)[1])
 const urls=stored.map(r=>r.url)
 assert.equal(read('odak-shell.bin'),html)
 for(const path of ['/odak-shell.bin',...links.map(([,n,v])=>'/'+n+'?v='+v)])assert.ok(urls.includes(origin+path))
 for(const request of stored){
  const url=new URL(request.url)
  assert.equal(url.origin,origin)
  assert.doesNotMatch(url.pathname,/^\/(?:api|_)/)
  const body=readFileSync(new URL(url.pathname.slice(1)||'index.html',dist))
  assert.equal(request.integrity,'sha256-'+createHash('sha256').update(body).digest('base64'))
 }
})
