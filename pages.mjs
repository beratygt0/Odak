// Public pages that work without an account. They are plain HTML made at build
// time; subjects, question counts and the exam day come from the app's own files.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const app=runInNewContext(read('lessons.js')+read('exams.js')+read('galaxy.js')+';({subjects,colors,common,advanced,langs,geometryId,topicList,courseName,examDate,exams,variantName,drawMoon})',{})
export const site='https://hubblestudy.com.tr/'
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const day=(iso,more={})=>new Date(iso+'T12:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC',...more})
const year=app.examDate.slice(0,4),second=new Date(Date.parse(app.examDate)+86400000).toISOString().slice(0,10)
// ÖSYM announces these with every calendar; renew them together with examDate.
const calendar={apply:'4 Şubat – 2 Mart 2027',results:'21 Temmuz 2027'}
if(!Object.values(calendar).every(x=>x.endsWith(year)))throw Error('YKS takvimi examDate ile aynı yıla ait değil.')
const minutes={TYT:165,AYT:180,YDT:120}
const total=rows=>rows.reduce((sum,row)=>sum+row[1],0)

const papers=['TYT','AYT SAY','AYT EA','AYT SÖZ','YDT'].map(key=>({key,rows:app.exams[key],name:app.variantName[key]?'AYT '+app.variantName[key]:key}))
const netPage={
 path:'net-hesaplama',link:'Net hesaplama',title:'Net Hesaplama: TYT, AYT ve YDT · Hubble',
 description:'TYT, AYT ve YDT netini ders ders hesapla. Doğru ve yanlışlarını yaz, netin anında çıksın. Ücretsiz, üyelik gerekmez.',
 heading:'TYT ve AYT net hesaplama',lead:'Doğru ve yanlışlarını yaz, netin anında çıksın.',
 tool:`<div class="tabs" role="group" aria-label="Sınav">${papers.map((p,i)=>`<button type="button" data-tab="${i}" aria-pressed="${!i}">${p.name}</button>`).join('')}</div>
 <div class="net">${papers.map((p,i)=>`<form data-paper="${i}" ${i?'hidden':''} autocomplete="off"><div class="net-head" aria-hidden="true"><span>Doğru</span><span>Yanlış</span><span>Net</span></div>${p.rows.map(([name,max,s])=>`<div class="net-row" data-max="${max}" style="--c:${app.colors[s]}"><b>${esc(name)}<small>${max} soru</small></b><input inputmode="numeric" maxlength="2" aria-label="${esc(name)} doğru"><input inputmode="numeric" maxlength="2" aria-label="${esc(name)} yanlış"><output>0</output></div>`).join('')}</form>`).join('')}
 <div class="net-total"><div><output id="netTotal" aria-live="polite">0</output><span>net</span></div><p id="netNote">120 soru</p><button type="button" class="quiet" id="netClear">Temizle</button></div></div>`,
 text:`<h2>Net nasıl hesaplanır?</h2><p>YKS’de dört yanlış bir doğruyu götürür. Yanlış sayını dörde böler, doğrundan çıkarırsın. Boş soru netini değiştirmez.</p><p class="example">30 doğru, 8 yanlış: <b>30 − 8 ÷ 4 = 28 net</b></p>
 <h2>Hangi dersten kaç soru var?</h2><div class="counts">${papers.map(p=>`<div><h3>${p.name}<small>${total(p.rows)} soru, ${minutes[p.key.split(' ')[0]]} dakika</small></h3><ul>${p.rows.map(([name,max])=>`<li>${esc(name)}<span>${max}</span></li>`).join('')}</ul></div>`).join('')}</div>`,
 call:['Bu neti kaybetme.','Denemelerini Hubble’a ekle, netinin nasıl değiştiğini ve en çok hangi konuda soru kaybettiğini gör.']
}
const countPage={
 path:'yks-sayac',link:'YKS’ye kaç gün kaldı?',title:`YKS’ye Kaç Gün Kaldı? ${year} YKS Sayacı · Hubble`,
 description:`${year} YKS’ye kaç gün kaldığını gör. TYT ${day(app.examDate)}, AYT ve YDT ${day(second)}. Başvuru ve sonuç tarihleri.`,
 heading:'YKS’ye kaç gün kaldı?',lead:'',
 tool:`<div class="count" data-exam="${app.examDate}"><div class="count-stars" id="countStars" aria-hidden="true"></div><p class="count-number"><strong id="countDays">${day(app.examDate,{year:undefined})}</strong><span id="countUnit"></span></p><p id="countNote">Kalan her gün bir yıldız.</p></div><section class="hours" hidden><h2><span id="hoursTotal"></span> çalışma saatin var.</h2><label><span id="hoursLabel"></span><input type="range" min="1" max="10" value="4" id="hoursRange"></label></section>`,
 text:`<h2>${year} YKS tarihleri</h2><dl class="dates"><div><dt>Başvuru</dt><dd>${calendar.apply}</dd></div><div><dt>TYT</dt><dd>${day(app.examDate,{weekday:'long'})}</dd></div><div><dt>AYT ve YDT</dt><dd>${day(second,{weekday:'long'})}</dd></div><div><dt>Sonuçlar</dt><dd>${calendar.results}</dd></div></dl><p class="small">Tarihler <a href="https://www.osym.gov.tr/yks-19-20-haziran-2027de-yapilacak" rel="noopener">ÖSYM’nin ${year} duyurusundan</a> alındı. Oturum saatleri ÖSYM kılavuzunda yer alır.</p>`,
 call:['Kalan günleri planla.','Hubble’da hangi gün ne çalışacağını yaz, süreni tut, tekrarlarını kaçırma.']
}
const order=[['TYT',[...app.common.slice(0,2),app.geometryId,...app.common.slice(2)]],['AYT',[...new Set(Object.values(app.advanced).flat())]],['YDT',[app.langs[0]]]]
const lessons=order.map(([paper,ids])=>{
 const list=[]
 for(const s of ids){
  const topics=app.topicList(s),same=list.find(x=>x.topics.join()===topics.join())
  if(same){same.name+=' ve '+app.courseName(s);continue}
  list.push({s,name:s===app.geometryId?'Geometri (TYT ve AYT)':paper==='YDT'?'Yabancı Dil':app.courseName(s),topics})
 }
 return [paper,list]
})
const topicPage={
 path:'yks-konulari',link:'YKS konuları',title:`${year} YKS Konuları: TYT ve AYT Konu Takip Listesi · Hubble`,
 description:`${year} TYT, AYT ve YDT konuları ders ders tek listede. Bitirdiğin konuyu işaretle, listeyi yazdır. Ücretsiz konu takip çizelgesi.`,
 heading:'YKS konuları',lead:'TYT ve AYT konu listesi. Bitirdiğine dokun, işaretin bu cihazda kalsın.',
 tool:`<div class="topics"><p class="done"><b id="topicDone">0</b> / ${lessons.flatMap(([,list])=>list).reduce((sum,x)=>sum+x.topics.length,0)} konu bitti<i><i id="topicBar"></i></i></p>${lessons.map(([paper,list])=>`<section><h2>${paper} konuları</h2>${list.map(x=>`<details style="--c:${app.colors[x.s]}" ${paper==='TYT'&&x===list[0]?'open':''}><summary><b>${esc(x.name)}</b><span data-count>${x.topics.length} konu</span></summary><ul>${x.topics.map(t=>`<li><label><input type="checkbox" value="${x.s}:${esc(t)}"><span>${esc(t)}</span></label></li>`).join('')}</ul></details>`).join('')}</section>`).join('')}<button type="button" class="quiet" id="topicPrint">Listeyi yazdır</button></div>`,
 text:'',
 call:['Konuların kaynaklarınla birlikte ilerlesin.','Hubble’da kitaplarını konu konu ekle, çözdüğün testi işaretle, tekrar gününü seç.']
}
const watchModes=[['Serbest',0],...Object.entries(minutes)]
const watchPage={
 path:'yks-kronometre',link:'YKS kronometre',title:'YKS Kronometre: TYT ve AYT Süresiyle Çalış · Hubble',
 description:'Ders çalışma süreni tut veya TYT 165, AYT 180, YDT 120 dakikalık gerçek sınav süresiyle deneme çöz. Ücretsiz online kronometre.',
 heading:'YKS kronometre',lead:'Süreni tut ya da gerçek sınav süresiyle deneme çöz.',
 tool:`<div class="watch"><div class="tabs" role="group" aria-label="Süre">${watchModes.map(([name,min],i)=>`<button type="button" data-minutes="${min}" aria-pressed="${!i}">${name}${min?` <small>${min} dk</small>`:''}</button>`).join('')}</div>
 <div class="watch-moon" aria-hidden="true"><svg viewBox="-60 -60 120 120" id="watchMoon">${app.drawMoon(0)}</svg></div><div class="watch-digits" id="watchDigits" role="timer">00:00:00</div><p id="watchNote" role="status"></p>
 <div class="watch-buttons"><button type="button" class="main" id="watchStart">Başlat</button><button type="button" class="quiet" id="watchReset" hidden>Sıfırla</button></div></div>`,
 text:`<h2>YKS’de süreler ne kadar?</h2><p>TYT’de 120 soru için 165 dakika, AYT’de 160 soruluk kitapçık için 180 dakika, YDT’de 80 soru için 120 dakika verilir.</p><h2>Sayfayı kapatırsam ne olur?</h2><p>Süre kaldığı yerden devam eder. Başlangıç saatin bu cihazda saklanır.</p>`,
 call:['Bu süreyi bir derse yaz.','Hubble her oturumu dersine kaydeder, haftanı grafikte gösterir ve yoldaşını büyütür.']
}
export const pages=[netPage,countPage,topicPage,watchPage]

export const renderPage=(page,css,js)=>`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#14121f"><title>${page.title}</title><meta name="description" content="${page.description}">
<link rel="canonical" href="${site+page.path}"><meta property="og:type" content="website"><meta property="og:site_name" content="Hubble"><meta property="og:locale" content="tr_TR"><meta property="og:url" content="${site+page.path}"><meta property="og:title" content="${page.title}"><meta property="og:description" content="${page.description}"><meta property="og:image" content="${site}paylas.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/odak-180.png"><style>${css}</style><script defer src="/pages.js?v=${js}"></script></head><body data-page="${page.path}">
<header><a class="brand" href="/"><img src="/icon.svg" width="34" height="34" alt="">Hubble</a><a class="enter" href="/">Ücretsiz başla</a></header>
<main><h1>${page.heading}</h1>${page.lead?`<p class="lead">${page.lead}</p>`:''}
${page.tool}
${page.text?`<article>${page.text}</article>`:''}</main>
<aside><div><h2>${page.call[0]}</h2><p>${page.call[1]} <b>Tamamen ücretsiz.</b></p><a class="main" href="/">Ücretsiz başla</a></div></aside>
<footer><nav aria-label="Diğer araçlar">${pages.filter(p=>p!==page).map(p=>`<a href="/${p.path}">${p.link}</a>`).join('')}</nav></footer></body></html>`
export const sitemap=()=>'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+['',...pages.map(p=>p.path)].map(path=>` <url><loc>${site+path}</loc></url>\n`).join('')+'</urlset>\n'
