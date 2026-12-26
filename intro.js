/* What a visitor sees before signing in: the login card, then what Hubble does.
   Every picture is drawn here; names, times and nets are examples. */
const introFree='Tamamen ücretsiz'
const introMate=(body,extra='')=>`<span class="mate ${extra}" style="--t:-2s"><svg viewBox="-60 -60 120 120" aria-hidden="true">${body}</svg></span>`
const introCrew=[['Defne',6.4,true],['Kerem',4.2,true],['Zeynep',2.7,true],['Emir',1.3,false]]
const introPlan=[[1,'Paragrafta Anlam ve Yapı','Test 4, 5, 6',true],[3,'Türev','Test 1, 2',true],[28,'Tork ve Denge','45 dk',false],[2,'Çemberde Açı','Tekrar',false]]
const introNets=[[20,8,18,12],[25,9,20,15],[22,9,19,12],[27,11,23,15],[26,9,22,14],[30,12,26,16]]
// The same mountains as in Denemeler: every exam a point, a darker face on each summit.
function introPeaks(){
 const x=i=>40+i*184,y=v=>(200-(v-34)*3.2).toFixed(1),top=introNets.map(row=>+y(sum(row)))
 const ridge=k=>'M-60 200V'+y(sum(introNets[0].slice(k))-9)+'L'+introNets.map((row,i)=>x(i)+' '+y(k?34+(sum(row.slice(k))-20)*.62:sum(row))).join('L')+'L1060 '+y(k?34+(sum(introNets[5].slice(k))-26)*.62:74)+'V200Z'
 const face=(at,i)=>{const n=i<5?[x(i+1),top[i+1]]:[1060,72],w=n[0]-x(i),h=200-at;return i<5&&n[1]<at?'':'M'+[[x(i),at],n,[n[0]-w*.1,200],[x(i)+w*.34,200],[x(i)+w*.06,at+h*.7],[x(i)+w*.28,at+h*.46],[x(i)+w*.03,at+h*.24]].map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z'}
 return '<svg class="intro-peaks" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">'+[1,20,0,24].map((s,k)=>'<path fill="'+colors[s]+'" d="'+ridge(k)+'"/>').join('')+'<path class="intro-shade" d="'+top.map(face).join('')+'"/></svg>'
}
const introAsks=[
 ['Hubble gerçekten ücretsiz mi?','Evet, tamamen. Ücretli bir sürümü yok, kart bilgisi istemez.'],
 ['Hangi alanlar için uygun?','Sayısal, eşit ağırlık, sözel, dil ve yalnız TYT’ye girecekler. Alanını seçince derslerin ve deneme türlerin ona göre gelir.'],
 ['Telefonuma nasıl yüklerim?','Mağazaya gerek yok. Sayfayı tarayıcıda açıp ana ekranına ekliyorsun, sonra uygulama gibi açılıyor.'],
 ['İnternetim yokken çalışır mı?','Evet. Bir kez giriş yaptığın cihazda kronometre, plan ve denemeler internetsiz de çalışır, bağlantı gelince eşitlenir.'],
 ['Kayıtlarım güvende mi?','Çalışma kayıtların sunucuda şifreli saklanır. Hesabını istediğin zaman silebilirsin.']
]
// Subjects with the same topic list are shown once on the page this number links to.
const introTopics=()=>[...new Set([...common,geometryId,...Object.values(advanced).flat(),langs[0]].map(s=>topicList(s).join('|')))].join('|').split('|').length
const introTools=()=>[
 ['yks-sayac',Math.max(0,Math.round((date(examDate)-date(day(new Date())))/86400000)),'gün','YKS sayacı'],
 ['net-hesaplama','28,75','net','Net hesaplama'],
 ['yks-konulari',introTopics(),'konu','YKS konuları'],
 ['yks-kronometre','165','dakika','YKS kronometre']
]
const introClock=ms=>[ms/3600000,ms/60000%60,ms/1000%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')
function introTop(card){
 return `<div class="intro"><div class="intro-hero"><a class="intro-brand" href="/"><img src="/icon.svg" width="38" height="38" alt="">Hubble</a>
 <div class="intro-lead"><h1>YKS çalışmanı tek yerden yönet.</h1><p>Çalışma programı, kronometre, TYT ve AYT deneme takibi, çalışma grupları. <b>${introFree}.</b></p></div>${card}</div>
 <section class="intro-moon" aria-labelledby="introMoon"><div id="introStage">${introMate(drawMoon(5),'studying')}</div>
  <div><h2 id="introMoon">Çalıştıkça yoldaşın büyür.</h2><p>Her saat bir aşama. Sekizinci saatte ziyaretçilerin bile olur.</p>
  <label class="intro-hours"><span id="introHour">5 saat</span><input type="range" min="0" max="8" value="5" style="--at:.625" id="introRange" aria-label="Çalışılan saat"></label></div></section>
 <div class="intro-grid">
  <section class="intro-crew"><h2>Birlikte çalış.</h2><p>Grubunda kimin çalıştığını ve bugün ne kadar çalıştığını anında gör.</p>
   <div aria-hidden="true">${introCrew.map(([name,hours,on])=>`<span class="${on?'on':''}">${introMate(on?drawMoon(Math.floor(hours)):restMoon(),on?'studying':'')}<b>${name}</b><time ${on?`data-ms="${hours*3600000}"`:''}>${introClock(hours*3600000)}</time></span>`).join('')}</div></section>
  <section class="intro-plan"><h2>Bugün ne çalışacağın belli.</h2><p>Görev, rutin ve tekrarların tek planda.</p>
   <ul aria-hidden="true">${introPlan.map(([s,name,note,done])=>`<li class="${done?'done':''}" style="--c:${colors[s]}"><i></i><span><b>${subjects[s]}</b><small>${name} · ${note}</small></span></li>`).join('')}</ul></section>
  <section class="intro-exams"><h2>Netlerin nereye gidiyor, gör.</h2><p>Denemelerini ekle, en çok hangi konuda soru kaybettiğini öğren.</p>
   <div aria-hidden="true"><strong>${sum(introNets[5])} net</strong><em>+${sum(introNets[5])-sum(introNets[4])}</em>${introPeaks()}</div></section>
 </div>
 <section class="intro-free"><h2>${introFree}.</h2><p>Paket yok, abonelik yok, reklam yok. Bütün özellikler herkese açık.</p><button type="button" class="primary" id="introStart">Ücretsiz başla</button></section>
 <section class="intro-asks"><h2>Merak edilenler</h2>${introAsks.map(([ask,answer])=>`<details><summary>${ask}</summary><p>${answer}</p></details>`).join('')}</section>
 <div class="intro-tools" role="navigation" aria-labelledby="introTools"><h2 id="introTools">Giriş yapmadan kullan</h2><div>${introTools().map(([path,figure,unit,label])=>`<a href="/${path}"><strong>${figure}<small> ${unit}</small></strong><span>${label}</span></a>`).join('')}</div></div></div>`
}
function bindIntro(root){
 const range=root.querySelector('#introRange')
 if(!range)return
 range.oninput=()=>{
  const step=+range.value
  range.style.setProperty('--at',step/8)
  root.querySelector('#introHour').textContent=step?step+' saat':'Yeni başladın'
  root.querySelector('#introStage svg').innerHTML=drawMoon(step)
 }
 root.querySelector('#introStart').onclick=()=>{
  window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})
  root.querySelector('#googleBtn')?.focus({preventScroll:true})
 }
 const began=Date.now(),clocks=[...root.querySelectorAll('[data-ms]')]
 const beat=setInterval(()=>{
  if(!range.isConnected)return clearInterval(beat)
  for(const clock of clocks)clock.textContent=introClock(+clock.dataset.ms+Date.now()-began)
 },1000)
}
