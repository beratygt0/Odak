'use strict'
const originalTYT=[['Türkçe',40,1],['Sosyal',20,20],['Matematik',40,0],['Fen',20,24]]
const social1=[['Edebiyat',24,4],['Tarih-1',10,31],['Coğrafya-1',6,32]]
const exams={
 TYT:[['Türkçe',40,1],['Tarih',5,20],['Coğrafya',5,21],['Felsefe',5,22],['Din / Ek Felsefe',5,23],['Temel Matematik',40,0],['Fizik',7,24],['Kimya',7,25],['Biyoloji',6,26]],
 'AYT EA':[['Matematik',40,3],...social1],
 'AYT SAY':[['Matematik',40,3],['Fizik',14,28],['Kimya',13,29],['Biyoloji',13,30]],
 'AYT SÖZ':[...social1,['Tarih-2',11,33],['Coğrafya-2',11,34],['Felsefe Grubu',12,35],['Din / Ek Felsefe',6,36]],
 YDT:[['Yabancı Dil',80,12]]
}
const legacyTYT=t=>t.type==='TYT'&&t.rows?.length===4
function schema(t){
 if(legacyTYT(t))return originalTYT
 if(t.type==='YDT'&&langs.includes(t.lang))return [[subjects[t.lang].slice(4),80,t.lang]]
 return exams[t.type]
}
function examOrder(){
 return db.track?[...new Set(['TYT',suggestedExam(db)])]:Object.keys(exams)
}
const paperName=t=>t.startsWith('AYT')?'AYT':t
const paperTabs=()=>[...new Set(examOrder().map(paperName))]
const paperDetails={'AYT EA':'Matematik ve Edebiyat-Sosyal 1','AYT SAY':'Matematik ve Fen','AYT SÖZ':'Edebiyat-Sosyal 1 ve Sosyal 2'}
function testCard(t){
 const rows=schema(t)
 return `<section class="card"><div class="row"><div class="grow"><h2>${esc(t.name)}</h2><small>${fmt(t.d)} · ${paperName(t.type)}${legacyTYT(t)?' · Eski format':''}</small></div><b>${tr(score(t))} net</b>${icon('test:'+t.id,'edit','Denemeyi düzenle')}</div>
 <div class="details result">${rows.map(([l,max,s],i)=>{
  const [a,b]=t.rows[i]
  return `<div class="row"><b>${dot(s)}${l}</b><span>${a} D · ${b} Y · ${max-a-b} B</span><span>${tr(net([a,b]))} net</span></div>`
 }).join('')}</div>${t.weak?'<p class="sub grow">'+esc(t.weak)+'</p>':''}</section>`
}
function tests(){
 const choices=paperTabs()
 if(!choices.includes(paperName(kind)))kind='TYT'
 const old=db.tests.filter(t=>!examOrder().includes(t.type))
 const ts=db.tests.filter(t=>examOrder().includes(t.type)&&paperName(t.type)===paperName(kind)).sort((a,b)=>a.d.localeCompare(b.d)),last=ts.at(-1)
 const sorted=last?schema(last).map(([l,max],i)=>[l,net(last.rows[i])/max]).sort((a,b)=>a[1]-b[1]):[]
 const dayshort=d=>fmt(d,{day:'2-digit',month:'2-digit'})
 return heading('Denemeler','Netlerini ve gelişimini takip et',plus('test','Deneme ekle'))+
 `<div class="stack"><section class="card">
 <div class="row auto">${tabs('kind',choices,choices.indexOf(paperName(kind)))}<b>${ts.length} deneme</b></div>`+
 (last?`<div class="mt row auto"><div><small>Son deneme</small><h2>${tr(score(last))} net</h2></div><div><small>En iyi sonuç</small><h2>${tr(Math.max(...ts.map(score)))} net</h2></div><div><small>Ortalama</small><h2>${tr(sum(ts.map(score))/ts.length)} net</h2></div></div>
 ${chart(ts.slice(-7).map(t=>[dayshort(t.d),score(t),tr(score(t))]))}
 <p class="sub">Son denemede net oranı en düşük ders · ${sorted.filter(x=>x[1]===sorted[0][1]).map(x=>x[0]).join(', ')}</p>
`:empty(paperName(kind)+' denemeni eklediğinde net grafiğin burada görünecek.'))+
 '</section>'+ts.reverse().map(testCard).join('')+
 (old.length?`<details><summary>Diğer alanlardaki denemeler (${old.length})</summary><div class="stack mt">${old.map(testCard).join('')}</div></details>`:'')+'</div>'
}
function editTest(o,put,remove){
 const opts=o.type?[o.type]:examOrder()
 const lang=o.type?o.lang:db.lang
 const list=type=>schema({...o,type,lang})
 const draft={}
 if(o.type)draft[o.type]=o.rows
 let current
 modal(remove?'Denemeyi düzenle':'Yeni deneme',field('Deneme adı','name',o.name)+
  duo(`<label>Oturum<select id="examtype" name="type">${options(opts.map(t=>opts.length>3&&paperDetails[t]?'AYT · '+paperDetails[t]:paperName(t)),opts.indexOf(o.type||kind))}</select></label>`,when(o.d))+
  '<div id="scores"></div>'+
  '<small id="exam-info"></small>',f=>{
   const type=opts[+f.type],rows=readRows()
   if(rows.some(([x,y],i)=>x+y>list(type)[i][1]))return error('Doğru ve yanlış toplamı soru sayısını aşıyor.')
   if(!rows.flat().some(Boolean))return error('En az bir dersin sonucunu gir.')
   if(examOrder().includes(type))kind=type
   put({type,rows,name:f.name,d:f.d,weak:o.weak||'',lang:type==='YDT'?lang:null})
   return tr(score({rows}))+' net kaydedildi'
  },remove)
 const readRows=()=>list(current).map((_,i)=>[+$('#a'+i).value,+$('#b'+i).value])
 function refresh(){
  const rows=readRows()
  rows.forEach(([a,b],i)=>{
   const el=$('#blank'+i),left=list(current)[i][1]-a-b
   el.textContent=left
   el.classList.toggle('red',left<0)
  })
  const blanks=sum(list(current).map(([,max],i)=>max-sum(rows[i])))
  const bad=rows.findIndex(([a,b],i)=>a+b>list(current)[i][1])
  $('#live-net').textContent=bad<0?tr(score({rows}))+' net · '+blanks+' boş':list(current)[bad][0]+' soru sınırı aşıldı'
 }
 function show(){
  if(current)draft[current]=readRows()
  current=opts[+$('#examtype').value]
  const sections=list(current)
  $('#exam-info').textContent='Her 4 yanlış 1 doğruyu götürür.'+
    (sections.some(([l])=>l.includes('Matematik'))?' Geometriyi matematiğe ekle.':'')+
    (sections.some(([l])=>l.startsWith('Din /'))?' Din dersinden muafsan o satıra ek felsefe sonucunu yaz.':'')
  $('#scores').innerHTML=`<div class="row paper"><b>${sum(sections.map(x=>x[1]))} soru</b><b id="live-net"></b></div>${legacyTYT(o)?'<small>Bu denemenin Sosyal ve Fen sonuçları toplu kaydedilmiş.</small>':''}
   <div class="examrow"><span>Ders</span><span>Doğru</span><span>Yanlış</span><span>Boş</span>${sections.map(([l,max,s],i)=>{
    const [a,b]=draft[current]?.[i]||['','']
    const input=(key,v)=>`<input id="${key+i}" type="number" inputmode="numeric" aria-label="${l} ${key==='a'?'doğru':'yanlış'}" min="0" max="${max}" value="${v}" placeholder="0">`
    return `<span class="exam-name">${dot(s)}${l} <small>${max} soru</small></span>${input('a',a)}${input('b',b)}<span id="blank${i}">${max}</span>`
   }).join('')}</div>`
  refresh()
 }
 $('#examtype').onchange=show
 $('#scores').oninput=refresh
 show()
}

