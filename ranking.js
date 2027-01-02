'use strict'
// Score and ranking estimate, measured against the 2026 YKS. Once a year, when the
// new results are out, the numbers below are replaced; PRODUCT.md tells how.
// `passed` counts the candidates at or above each placement score in `scoreSteps`
// and comes from ÖSYM. ÖSYM does not announce what a net is worth, so `base` and the
// points per net were solved from the published nets and scores of placed candidates.
const yksYear=2026
const scoreSteps=[560,550,530,510,490,470,450,430,410,390,370,350,330,310,290,270,250,230,210,190,170,150,130,115]
const scoreTypes={
 TYT:{name:'TYT',paper:'TYT',base:150.67842,tyt:[2.7138,3.13278,3.24835,2.5786],own:[],
  passed:[1,112,2045,8638,22600,45313,76021,115071,163211,225038,305570,412011,553526,735519,961261,1219171,1499060,1782951,2033331,2166477,2186977,2187734,2187742,2187743]},
 SAY:{name:'Sayısal',paper:'AYT SAY',base:121.65191,tyt:[1.23004,1.41992,1.4723,1.16879],own:[3.02153,2.53475,2.51594,2.61415],
  passed:[1,154,3500,12887,27402,44919,63669,83511,105112,129485,157778,191247,232317,282213,344726,425443,533920,681176,858167,1019046,1117304,1135198,1135713,1135718]},
 EA:{name:'Eşit ağırlık',paper:'AYT EA',base:123.33889,tyt:[1.19867,1.38375,1.43481,1.13894],own:[2.94443,3.2829,2.36631,2.54533],
  passed:[1,12,98,394,1118,2482,5299,12363,29700,58772,97839,148570,215631,307918,429479,585271,775922,990764,1196809,1347025,1412649,1421093,1421289,1421290]},
 SÖZ:{name:'Sözel',paper:'AYT SÖZ',base:122.71981,tyt:[1.14394,1.32054,1.36923,1.08693],own:[3.13294,2.25821,2.42903,3.23617,2.93264,4.20301,1.9917],
  passed:[1,4,14,69,221,606,1566,4058,10184,22750,45237,82479,140496,223004,333238,474443,642816,814264,953036,1040347,1078859,1085505,1085697,1085698]},
 // Measured on English; the other languages come within a few points of it.
 DİL:{name:'Dil',paper:'YDT',base:109.7671,tyt:[1.42478,1.64476,1.70543,1.35381],own:[2.58543],
  passed:[1,14,231,942,2252,4241,7472,12254,18566,26352,34585,43129,51784,60948,70670,81109,92274,104127,116152,125789,131233,132714,132825,132826]}
}
const tytMax=[40,20,40,20]
// TYT is scored in four blocks. The oldest records hold exactly these four rows.
const tytNets=t=>legacyTYT(t)?t.rows.map(net):layers.TYT.map(([,rows])=>sum(rows.map(i=>net(t.rows[i]))))
function examPoints(type,tyt,own=[]){
 const {base,tyt:first,own:second}=scoreTypes[type]
 // Below half a net in these tests ÖSYM gives no score at all.
 if(Math.max(tyt[0],tyt[2])<.5||second.length&&Math.max(...own)<.5)return null
 return Math.min(500,Math.max(100,base+sum(first.map((w,i)=>w*tyt[i]))+sum(second.map((w,i)=>w*own[i]))))
}
// Whoever was placed in a programme the year before gets half of it.
const obpPoints=()=>(db.obp||0)*(db.placed?.06:.12)
// Between two published counts the number of candidates changes by a steady ratio.
function rankAt(type,points){
 const {passed}=scoreTypes[type],i=scoreSteps.findIndex(step=>points>=step)
 if(i<1)return i?passed.at(-1):1
 const part=(scoreSteps[i-1]-points)/(scoreSteps[i-1]-scoreSteps[i])
 return Math.round(passed[i-1]**(1-part)*passed[i]**part)
}
function pointsFor(type,rank){
 const {passed}=scoreTypes[type],i=passed.findIndex(n=>n>=rank)
 if(i<1)return i?scoreSteps.at(-1):scoreSteps[0]
 return scoreSteps[i-1]-(scoreSteps[i-1]-scoreSteps[i])*Math.log(rank/passed[i-1])/Math.log(passed[i]/passed[i-1])
}
// An estimate is not finer than this.
function roundRank(n){
 const step=Math.max(1,10**(String(Math.round(n)).length-2)/2)
 return Math.max(1,Math.round(n/step)*step)
}
const pointText=n=>n.toLocaleString('tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1})
const paperType=t=>Object.keys(scoreTypes).find(type=>scoreTypes[type].paper===t.type)
// A TYT counts for the ranking of the student's own field.
const rankType=t=>t.type==='TYT'&&db.track||paperType(t)
const papersOf=type=>db.tests.filter(t=>t.type===scoreTypes[type].paper&&!isBranch(t)).sort((a,b)=>a.d.localeCompare(b.d))
// The newest exam goes with the newest one of the other paper, an older exam with the nearest by date.
function partner(t,same,others){
 if(t===same.at(-1))return others.at(-1)
 const far=x=>Math.abs(date(x.d)-date(t.d))
 return others.reduce((a,b)=>a&&far(a)<far(b)?a:b,undefined)
}
// Returns nothing for an exam without a score, and `missing` while the other paper is not there yet.
function estimate(type,t){
 const tyts=papersOf('TYT'),owns=type==='TYT'?[]:papersOf(type)
 const tyt=t.type==='TYT'?t:partner(t,owns,tyts),own=type==='TYT'?null:t.type==='TYT'?partner(t,tyts,owns):t
 if(!tyt)return {type,missing:'TYT'}
 if(type!=='TYT'&&!own){const x=estimate('TYT',t);return x&&{...x,missing:type}}
 const nets=[tytNets(tyt),own?own.rows.map(net):[]],exam=examPoints(type,...nets)
 if(exam===null)return null
 const points=exam+obpPoints()
 return {type,tyt,own,nets,exam,points,rank:db.obp?rankAt(type,points):0}
}
// The ranking target belongs to the student's own field; without one it is not a TYT ranking.
const rankGoal=type=>db.rank&&(db.track?db.track===type:type!=='TYT')?db.rank:0
// How many nets the target still takes when they come evenly from the questions lost now.
function netsToGoal({type,nets:[tyt,own],points},goal){
 const {tyt:first,own:second,paper}=scoreTypes[type]
 const lost=[...first.map((w,i)=>[w,tytMax[i]-tyt[i]]),...second.map((w,i)=>[w,exams[paper][i][1]-own[i]])]
 const room=sum(lost.map(x=>x[1])),nets=(pointsFor(type,goal)-points)*room/sum(lost.map(([w,n])=>w*n))
 return nets>room?Infinity:Math.max(0,Math.ceil(nets-.01))
}
function goalLine(x){
 const goal=rankGoal(x.type)
 if(!goal)return ''
 const nets=netsToGoal(x,goal),first='İlk '+tr(goal)
 return nets===Infinity?'Hedefin i'+first.slice(1):nets?first+' için '+nets+' net daha':first+' hedefinin içindesin'
}
const rankName=type=>'Tahmini '+(type==='TYT'?'TYT':scoreTypes[type].name.toLocaleLowerCase('tr'))+' sıralaman'
function rankChange(a,b){
 const n=roundRank(a)-roundRank(b)
 return n?`<em class="${n>0?'up':'down'}" aria-label="${tr(Math.abs(n))} sıra ${n>0?'öne':'geriye'}">${n>0?'↑':'↓'} ${tr(Math.abs(n))}</em>`:''
}
// What the shown nets would mean in the real exam, beside the net itself.
function rankChip(t,before){
 const type=rankType(t),x=estimate(type,t)
 if(!x)return ''
 const chip=(act,top,main,foot)=>`<button type="button" class="peaks-rank" data-act="${esc(act)}"><small>${top}</small><span>${main}</span><small>${foot}</small></button>`
 if(!x.nets)return chip('test','Tahmini sıralaman','<b class="ask">TYT denemesi ekle</b>','Puan, TYT ile birlikte hesaplanır')
 if(!x.rank)return chip('exam-rank:'+t.id,rankName(x.type),'<b class="ask">OBP’ni ekle</b>','OBP’siz puanın '+pointText(x.exam))
 const past=before&&estimate(type,before),foot=x.missing?scoreTypes[type].name+' için '+paperName(scoreTypes[type].paper)+' denemesi ekle':goalLine(x)
 return chip('exam-rank:'+t.id,rankName(x.type),`<b>${tr(roundRank(x.rank))}</b>${past?.rank&&past.type===x.type?rankChange(past.rank,x.rank):''}`,pointText(x.points)+' puan'+(foot?' · '+foot:''))
}

// The way to the target on a logarithmic scale, because halving a ranking takes the same effort everywhere.
function rankRoad(ranks,goal){
 const from=Math.log10(Math.max(...ranks)*1.5),to=Math.max(0,Math.min(from-1,Math.log10(Math.min(...ranks,goal||Infinity)/2.5)))
 const place=rank=>Math.min(1,Math.max(0,(from-Math.log10(rank))/(from-to))),marks=[]
 for(const k of [1,5,2])for(let p=0;p<7;p++){
  const n=k*10**p,at=place(n)
  if(at>.05&&at<.95&&marks.every(m=>Math.abs(place(m)-at)>.17))marks.push(n)
 }
 return {place,marks}
}
const shortRank=n=>n>=1e6?tr(n/1e6)+' milyon':n>=1000?tr(n/1000)+' bin':tr(n)
// The estimate in full: where the student stands, what a net is worth and what more nets would bring.
function rankSheet(id,shown){
 const t=db.tests.find(x=>x.id===id)
 if(!t)return
 const main=estimate(rankType(t),t),type=shown||main?.type,x=type===main?.type?main:estimate(type,type==='TYT'?main?.tyt||t:t)
 if(!x?.nets)return
 if(!db.obp)return editObp(()=>rankSheet(id))
 const paper=x.own&&schema(x.own),start=x.nets.flat(),nets=[...start]
 const rows=[...layers.TYT.map(([name,[row]],i)=>({name,max:tytMax[i],s:exams.TYT[row][2],w:scoreTypes[type].tyt[i]})),...(paper||[]).map(([name,max,s],i)=>({name,max,s,w:scoreTypes[type].own[i]}))]
 const list=papersOf(paperType(t)),past=list.slice(0,list.indexOf(t)).slice(-7).map(e=>estimate(type,e)).filter(e=>e?.rank&&e.type===type).map(e=>e.rank)
 const goal=rankGoal(type),road=rankRoad([...past,x.rank],goal),left=rank=>(100*road.place(rank)).toFixed(2)+'%'
 const kinds=[...new Set([main.type,'TYT'])]
 const row=(r,i)=>`<label class="rank-net" style="--c:${colors[r.s]}"><span>${esc(r.name)}</span><small></small><b></b><input type="range" min="${Math.min(0,start[i])}" max="${r.max}" step="any" value="${start[i]}"></label>`
 const part=(e,list,from)=>`<section><small>${esc((e.name.startsWith(paperName(e.type))?'':paperName(e.type)+', ')+e.name+', '+fmt(e.d))}</small>${list.map((r,i)=>row(r,from+i)).join('')}</section>`
 dlg.innerHTML=`<div class="exam-entry rank-sheet"><div class="rank-sky">${title('Tahmini sıralama',icon('close','close','Kapat'))}
  <div class="rank-now"><div aria-live="polite"><strong></strong><span></span></div>${kinds.length>1?`<div class="peaks-tabs">${kinds.map(k=>`<button type="button" data-kind="${k}" aria-pressed="${k===type}">${scoreTypes[k].name}</button>`).join('')}</div>`:''}</div>
  <div class="rank-road" aria-hidden="true"><i class="rank-done"></i>${past.map(r=>`<i class="rank-past" style="left:${left(r)}"></i>`).join('')}${goal?`<i class="rank-flag" style="left:${left(goal)}">${ic('goal')}</i>`:''}${planetMark()}${road.marks.map(n=>`<small style="left:${left(n)}">${shortRank(n)}</small>`).join('')}</div>
  <button type="button" class="rank-goal" data-act="exam-rankgoal:${esc(id)}"><span></span>${ic('edit')}</button></div>
  <div class="row rank-try"><h3>Netlerini artırıp dene</h3><button type="button" class="text" hidden>Sıfırla</button></div>
  ${part(x.tyt,rows.slice(0,4),0)}${x.own?part(x.own,rows.slice(4),4):''}
  <button type="button" class="rank-obp" data-act="exam-obp:${esc(id)}"><span class="grow"><b>OBP ${netText(db.obp)}</b><small>Puanına ${pointText(obpPoints())} ekliyor</small></span>${ic('edit')}</button>
  <p class="rank-note">${yksYear} YKS sonuçlarına göre tahmin. Denemenin zorluğu sonucu değiştirir.</p></div>`
 const inputs=[...dlg.querySelectorAll('.rank-net input')],reset=dlg.querySelector('.rank-try button')
 function draw(){
  const mine=[nets.slice(0,4),nets.slice(4)],exam=examPoints(type,...mine),points=exam===null?0:exam+obpPoints(),rank=exam===null?0:rankAt(type,points)
  const now={type,nets:mine,points,rank}
  dlg.querySelector('.rank-now strong').textContent=rank?tr(roundRank(rank)):'–'
  dlg.querySelector('.rank-now span').textContent=rank?pointText(points)+' puan':'En az yarım net gerekiyor'
  if(rank)dlg.querySelector('.rank-road').style.setProperty('--at',left(rank))
  dlg.querySelector('.rank-goal span').textContent=!db.rank?'Hedef sıralama belirle':rank&&goalLine(now)||'Hedefin '+(db.track&&db.track!==type?scoreTypes[db.track].name.toLocaleLowerCase('tr')+' için ':'')+'ilk '+tr(db.rank)
  rows.forEach((r,i)=>{
   const label=inputs[i].parentElement,gain=rank&&nets[i]<r.max?rank-rankAt(type,points+r.w*Math.min(1,r.max-nets[i])):0
   label.querySelector('small').textContent=gain>0?'+1 net · '+tr(roundRank(gain))+' kişi':''
   label.querySelector('b').textContent=netText(nets[i])
   label.classList.toggle('moved',nets[i]!==start[i])
   inputs[i].style.setProperty('--at',100*Math.max(0,nets[i])/r.max+'%')
   inputs[i].setAttribute('aria-valuetext',netText(nets[i])+' net')
  })
  reset.hidden=nets.every((n,i)=>n===start[i])
 }
 inputs.forEach((input,i)=>{
  const set=n=>{nets[i]=Math.min(rows[i].max,Math.max(Math.min(0,start[i]),n));input.value=nets[i];draw()}
  input.oninput=()=>set(Math.round(+input.value))
  input.onkeydown=e=>{
   const n=nets[i],to={ArrowRight:Math.floor(n)+1,ArrowUp:Math.floor(n)+1,ArrowLeft:Math.ceil(n)-1,ArrowDown:Math.ceil(n)-1}[e.key]
   if(to!==undefined){e.preventDefault();set(to)}
  }
 })
 reset.onclick=()=>{start.forEach((n,i)=>{nets[i]=n;inputs[i].value=n});draw()}
 for(const b of dlg.querySelectorAll('[data-kind]'))b.onclick=()=>rankSheet(id,b.dataset.kind)
 draw()
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}

// A diploma grade and the OBP never overlap, so one field takes either of them.
function readObp(text){
 const raw=String(text||'').trim().replace(',','.')
 if(!raw)return null
 const n=/^\d{2,3}(?:\.\d{1,4})?$/.test(raw)?Number(raw):0,obp=Math.round(n<=100?n*500:n*100)/100
 if(obp<250||obp>500)throw Error('Diploma notunu 50 ile 100, OBP’ni 250 ile 500 arasında gir.')
 return obp
}
const obpFields=p=>`<label>OBP veya diploma notu<input name="obp" aria-describedby="obpHint" inputmode="decimal" maxlength="8" autocomplete="off" placeholder="Örneğin 87,4" value="${p.obp?netText(p.obp):''}"><small id="obpHint" aria-live="polite"></small></label>
 <label class="check-line"><input type="checkbox" name="placed" ${p.placed?'checked':''}><span>Geçen yıl bir bölüme yerleştim</span></label>`
function bindObp(form){
 const {obp,placed}=form.elements,hint=form.querySelector('#obpHint')
 const draw=(check=false)=>{
  let n=null,invalid=false
  try{n=readObp(obp.value)}catch{invalid=check}
  obp.setAttribute('aria-invalid',String(invalid))
  hint.classList.toggle('red',invalid)
  hint.textContent=n?'OBP’n '+netText(n)+', puanına '+pointText(n*(placed.checked?.06:.12))+' ekler':'Diploma notu 50–100 · OBP 250–500'
  placed.closest('label').hidden=!n
 }
 obp.oninput=placed.onchange=()=>draw()
 obp.onblur=()=>draw(true)
 form.addEventListener('submit',e=>{
  draw(true)
  if(obp.getAttribute('aria-invalid')==='true'){
   e.preventDefault();e.stopImmediatePropagation();obp.focus()
  }
 },true)
 draw()
}
function sheetForm(heading,html,submit,done){
 dlg.innerHTML=title(heading,icon('close','close','Kapat'))+`<form novalidate>${html}<p id="error" class="red" role="alert" hidden></p><button class="primary">Kaydet</button></form>`
 const form=dlg.querySelector('form')
 form.onsubmit=e=>{
  e.preventDefault()
  let text
  try{text=submit(Object.fromEntries(new FormData(form)))}catch(problem){return error(problem.message)}
  save();render();toast(text)
  if(done)done();else dlg.close()
 }
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
 return form
}
function editObp(done){
 bindObp(sheetForm('OBP',obpFields(db),f=>{
  Object.assign(db,{obp:readObp(f.obp),placed:!!f.placed})
  return db.obp?'OBP kaydedildi':'OBP kaldırıldı'
 },done))
}
function editRankGoal(done){
 const form=sheetForm('Hedef sıralama',rankField(db),f=>{
  db.rank=readRank(f.rank)
  return db.rank?'Hedef sıralama kaydedildi':'Hedef sıralama kaldırıldı'
 },done)
 bindRank(form)
}
