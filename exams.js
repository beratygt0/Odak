'use strict'
const originalTYT=[['Türkçe',40,1],['Sosyal',20,20],['Matematik',40,0],['Fen',20,24]]
const paper=rows=>rows.map(([s,max])=>[courseName(s),max,s])
const social1=[[4,24],[31,10],[32,6]]
const exams={
 TYT:paper([[1,40],[20,5],[21,5],[22,5],[23,5],[0,40],[24,7],[25,7],[26,6]]),
 'AYT EA':paper([[3,40],...social1]),
 'AYT SAY':paper([[3,40],[28,14],[29,13],[30,13]]),
 'AYT SÖZ':paper([...social1,[33,11],[34,11],[35,12],[36,6]]),
 YDT:[['Yabancı Dil',80,12]]
}
const legacyTYT=t=>t.type==='TYT'&&t.rows?.length===4
function schema(t){
 if(t.own)return t.own.parts.map(([s,max])=>[ownLabel(s),max,s])
 if(legacyTYT(t))return originalTYT
 if(t.type==='YDT'&&langs.includes(t.lang))return [[courseName(t.lang),80,t.lang]]
 return exams[t.type]
}
function examOrder(){
 return db.track?[...new Set(['TYT',suggestedExam(db)])]:Object.keys(exams)
}
const paperName=t=>t.startsWith('AYT')?'AYT':t
const paperTabs=()=>[...new Set(examOrder().map(paperName))]
// A ready subject ("branş") exam keeps the rows of its full paper and lists the
// answered ones in `part`. An exam kind the student created (a "kit") carries its
// own subjects, question counts, results and optional topic scope in `own`, and
// leaves `rows` at zero. `topics` lists a subject's topics and `counts` how many
// questions each one has; a subject without them covers every topic.
// Older clients ignore both fields and still read a valid record.
const ownLabel=s=>s===geometryId?'Geometri':subjects[s]
const ownTopics=(t,s)=>t.own?.topics?.[s]
const rowsIn=t=>t.own?t.own.rows:t.rows
const partOf=t=>t.part||rowsIn(t).map((_,i)=>i)
const isBranch=t=>!!(t.part||t.own)
const readyParts=[['Türkçe',[0]],['Matematik',[5]],['Sosyal',[1,2,3,4]],['Fen',[6,7,8]]]
// Chart layers. TYT and AYT SÖZ have too many small subjects to stack one by one.
const layers={
 TYT:[['Türkçe',[0]],['Sosyal',[1,2,3,4]],['Matematik',[5]],['Fen',[6,7,8]]],
 'AYT SÖZ':[['Edebiyat',[0]],['Tarih',[1,3]],['Coğrafya',[2,4]],['Felsefe ve Din',[5,6]]]
}
const variantName={'AYT SAY':'Sayısal','AYT EA':'Eşit ağırlık','AYT SÖZ':'Sözel'}
const partKey=(type,part)=>part.map(i=>exams[type][i][2]).join(',')
const partName=(type,part)=>type==='TYT'&&readyParts.some(([,rows])=>rows.join()===part.join())?'TYT '+readyParts.find(([,rows])=>rows.join()===part.join())[0]:
 part.map(i=>subjects[exams[type][i][2]]).join(', ')
// Different subjects never share a chart, even when their kind has one name.
const kitKey=(id,parts)=>'k'+id+'_'+parts.map(([s])=>s).join('-')
const seriesKey=t=>t.own?kitKey(t.own.id,t.own.parts):t.part?partKey(t.type,t.part):t.type
const examTitle=t=>t.own?db.examKits?.[t.own.id]?.name||t.own.name:t.part?partName(t.type,t.part):paperName(t.type)
const kitInPlan=parts=>parts.every(([s])=>relevant(s))
function partChoices(){
 return [...readyParts.map(([name,part])=>({type:'TYT',part,name,key:partKey('TYT',part),s:exams.TYT[part[0]][2]})),
  ...Object.entries(db.examKits||{}).filter(([,kit])=>kitInPlan(kit.parts)).map(([id,kit])=>({own:{id,...kit},name:kit.name,key:kitKey(id,kit.parts),s:kit.parts[0][0]}))]
}
// Geometry is asked inside the mathematics rows; legacy TYT rows cover several courses.
function rowCourses(t,i){
 const s=schema(t)[i][2]
 if(legacyTYT(t)&&s===20)return [20,21,22,23]
 if(legacyTYT(t)&&s===24)return [24,25,26]
 return (s===0||s===3)&&!ownTopics(t,s)&&!t.own?.parts.some(p=>p[0]===geometryId)?[s,geometryId]:[s]
}
const lostIn=(t,i)=>schema(t)[i][1]-rowsIn(t)[i][0]
const lostTotal=t=>sum(partOf(t).map(i=>lostIn(t,i)))
const inPlan=t=>t.own?kitInPlan(t.own.parts):t.part?t.part.every(i=>relevant(exams[t.type][i][2])):examOrder().includes(t.type)
const kitPartsValid=parts=>Array.isArray(parts)&&parts.length>0&&parts.length<=20&&new Set(parts.map(p=>p?.[0])).size===parts.length&&parts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p[0]>=0&&p[0]<subjects.length&&p[1]>0&&p[1]<=120)
const kitNameValid=name=>typeof name==='string'&&!!name.trim()&&name.length<500
const kitTopicsValid=(topics,parts)=>topics==null||typeof topics==='object'&&!Array.isArray(topics)&&Object.entries(topics).every(([s,names])=>parts.some(p=>String(p[0])===s)&&Array.isArray(names)&&names.length>0&&names.length<=200&&new Set(names).size===names.length&&names.every(kitNameValid))
const kitCountsValid=(counts,topics,parts)=>counts==null||typeof counts==='object'&&!Array.isArray(counts)&&Object.entries(counts).every(([s,list])=>Array.isArray(list)&&list.length===topics?.[s]?.length&&list.every(n=>Number.isSafeInteger(n)&&n>0)&&sum(list)===parts.find(p=>String(p[0])===s)?.[1])
const kitIdValid=id=>typeof id==='string'&&/^[\da-f-]{36}$/.test(id)
function examKitsValid(kits){
 return !!kits&&typeof kits==='object'&&!Array.isArray(kits)&&Object.entries(kits).every(([id,kit])=>kitIdValid(id)&&!!kit&&kitNameValid(kit.name)&&kitPartsValid(kit.parts)&&kitTopicsValid(kit.topics,kit.parts)&&kitCountsValid(kit.counts,kit.topics,kit.parts))
}
function ownValid({id,name,parts,rows,topics,counts}){
 return kitIdValid(id)&&kitNameValid(name)&&kitPartsValid(parts)&&kitTopicsValid(topics,parts)&&kitCountsValid(counts,topics,parts)&&Array.isArray(rows)&&rows.length===parts.length&&
  rows.every((row,i)=>Array.isArray(row)&&row.length===2&&row.every(n=>Number.isSafeInteger(n)&&n>=0)&&sum(row)<=parts[i][1])
}
function examValid(t){
 const count=n=>Number.isSafeInteger(n)&&n>0&&n<=120
 const part=t.part==null||Array.isArray(t.part)&&t.part.length>0&&!legacyTYT(t)&&t.part.every((n,i)=>Number.isSafeInteger(n)&&n>=0&&n<t.rows.length&&(!i||n>t.part[i-1]))
 return part&&(t.own==null||typeof t.own==='object'&&t.part==null&&ownValid(t.own))&&(t.miss==null||Array.isArray(t.miss)&&t.miss.length<=500&&t.miss.every(m=>m&&Number.isSafeInteger(m.s)&&m.s>=0&&m.s<subjects.length&&typeof m.name==='string'&&m.name.length<500&&count(m.n)))
}
const paperMax=type=>sum(exams[type].map(r=>r[1]))
function examGoalsValid(goals){
 return !!goals&&typeof goals==='object'&&!Array.isArray(goals)&&Object.entries(goals).every(([type,n])=>Object.hasOwn(exams,type)&&Number.isSafeInteger(n)&&n>0&&n<=paperMax(type))
}
// Editing a result may leave fewer lost questions than were marked before.
function trimMiss(t){
 const room=new Map(partOf(t).map(i=>[i,lostIn(t,i)]))
 return (t.miss||[]).map(m=>{
  const row=[...room.keys()].find(i=>rowCourses(t,i).includes(m.s)),n=Math.min(m.n,room.get(row)||0)
  if(row!==undefined)room.set(row,room.get(row)-n)
  return {...m,n}
 }).filter(m=>m.n>0)
}
// A subject limited to one topic can only lose questions there.
const singleTopic=(t,i)=>{const [s]=t.own?.parts[i]||[],names=ownTopics(t,s);return names?.length===1?{s,name:names[0]}:null}
function markSingles(t){
 const single=partOf(t).map(i=>({...singleTopic(t,i),n:lostIn(t,i)})).filter(m=>m.name)
 return [...(t.miss||[]).filter(m=>!single.some(x=>x.s===m.s)),...single.filter(m=>m.n>0)]
}

const netText=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:2})
const signedNet=n=>n?(n>0?'+':'−')+netText(Math.abs(n)):'0'
const netChange=n=>`<em class="${n>0?'up':n<0?'down':''}">${signedNet(n)}</em>`
const examView={tab:'',series:'',pick:'',focus:-1,all:false,topics:false,scroll:null,drawn:''}
const branchTab='Branş'
function examSeries(tab){
 const map=new Map()
 for(const t of db.tests.filter(t=>inPlan(t)&&(tab===branchTab?isBranch(t):!isBranch(t)&&paperName(t.type)===tab))){
  const key=seriesKey(t)
  if(!map.has(key))map.set(key,{key,name:isBranch(t)?examTitle(t):variantName[t.type]||t.type,max:sum(partOf(t).map(i=>schema(t)[i][1])),list:[]})
  map.get(key).list.push(t)
 }
 for(const x of map.values())x.list.sort((a,b)=>a.d.localeCompare(b.d))
 return [...map.values()].sort((a,b)=>b.max-a.max||a.name.localeCompare(b.name,'tr'))
}
const newest=rows=>rows.reduce((a,b)=>!a||b.d>=a.d?b:a,null)
function examState(){
 const names=[...paperTabs(),branchTab],mine=db.tests.filter(inPlan)
 const last=newest(mine.filter(t=>!isBranch(t)))
 const tab=names.includes(examView.tab)?examView.tab:last?paperName(last.type):mine.length?branchTab:names.includes(paperName(kind))?paperName(kind):'TYT'
 const series=examSeries(tab),recent=newest(series.flatMap(x=>x.list))
 const chosen=series.find(x=>x.key===examView.series)||series.find(x=>x.list.includes(recent))
 return {names,tab,series,chosen,list:chosen?.list||[]}
}
// Stack the subjects of the paper, or the parts of the subject the student opened.
function examLayers(list,focus=-1){
 const t=list.find(x=>!legacyTYT(x))||list[0],rows=schema(t),single=i=>[rows[i][0],[i]]
 const base=isBranch(t)?partOf(t).map(single):!legacyTYT(t)&&layers[t.type]||rows.map((_,i)=>single(i))
 const opened=base[focus],mixed=list.some(legacyTYT)&&!legacyTYT(t)
 const parts=opened&&!mixed?opened[1].map(single):opened?[opened]:base
 return {base,opened,parts}
}
const layerColor=(t,[,rows])=>colors[schema(t)[rows[0]][2]]
function layerNet(t,layer,base){
 // Legacy TYT rows are already grouped in the same order as the layers.
 if(legacyTYT(t)&&base.length===4)return net(t.rows[base.indexOf(layer)])
 return sum(layer[1].map(i=>net(rowsIn(t)[i])))
}
function studiedBetween(before,t,courses){
 const wanted=new Set(courses)
 return sum([...dailyData()].filter(([d])=>d>before.d&&d<=t.d).flatMap(([,x])=>[...x.parts].filter(([s])=>wanted.has(s)).map(([,ms])=>ms)))
}
function missTopics(list,courses=null){
 const marked=list.filter(t=>t.miss?.length),recent=new Set(marked.slice(-3)),map=new Map()
 for(const t of marked)for(const m of t.miss){
  const name=topicName(m.name),key=m.s+':'+name
  if(courses&&!courses.includes(m.s))continue
  if(!map.has(key))map.set(key,{s:m.s,name,lost:0,all:0,by:new Map()})
  const row=map.get(key)
  row.by.set(t.id,(row.by.get(t.id)||0)+m.n);row.all+=m.n
  if(recent.has(t))row.lost+=m.n
 }
 return {count:recent.size,rows:[...map.values()].filter(x=>x.lost).sort((a,b)=>b.lost-a.lost||b.all-a.all||a.name.localeCompare(b.name,'tr'))}
}
function nextReview(s,name){
 const wanted=simpleText(topicName(name))
 return db.topics.filter(t=>t.s===s&&simpleText(topicName(t.name))===wanted)
  .flatMap(t=>reviewDates(t).map((d,i)=>({id:t.id,d,done:t.checks[i]})))
  .filter(x=>!x.done&&x.d>=now()).sort((a,b)=>a.d.localeCompare(b.d))[0]
}

function planetMark(){
 const theme=themeKey(db.theme),[ice,light,mid,dark]={saturn:['#fff6ee','#ffdfb8','#e698ad','#72518f'],mars:['#fff4cb','#ffc179','#ec6948','#842349'],neptune:['#dcffff','#7ee6ff','#368ef9','#382582']}[theme]
 const ring=front=>theme==='saturn'?`<path d="M-44 0 A44 10.5 0 0 ${front?0:1} 44 0" fill="none" stroke="${ice}" stroke-width="3" opacity="${front?.85:.7}"/>`:''
 return `<svg class="peaks-planet" aria-hidden="true" viewBox="-68 -46 136 92"><defs><radialGradient id="peakWorld" cx=".29" cy=".21" r=".82"><stop stop-color="${ice}"/><stop offset=".41" stop-color="${light}"/><stop offset=".77" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient><radialGradient id="peakGlow"><stop stop-color="${light}" stop-opacity=".6"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient></defs><circle r="46" fill="url(#peakGlow)"/><g transform="rotate(-16)">${ring(false)}<circle r="25" fill="url(#peakWorld)"/>${ring(true)}</g></svg>`
}
const peakStars=(()=>{
 const spots=[[486,28,1.2],[548,126,1.4],[624,58,1],[704,24,1.6],[770,96,1],[806,150,1.3],[560,196,1],[1084,58,1.2],[1122,34,1.1],[1170,100,1.5],[1140,146,1],[1104,176,1.3]]
 return `<svg class="peaks-stars" aria-hidden="true" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMin slice"><g fill="#fff6ee" opacity=".65">${spots.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M664 44l-74 41 3 1z" fill="#fff6ee" opacity=".45"/></svg>`
})()
// Gaps follow the calendar, within limits that keep every exam easy to tap.
function peakPositions(list){
 const days=list.slice(1).map((t,i)=>Math.round((date(t.d)-date(list[i].d))/86400000))
 const mean=sum(days)/days.length||1
 const gaps=days.map(n=>Math.min(1.5,Math.max(.75,n/mean))),width=sum(gaps)
 let at=0
 return {width,x:[...(width?[0]:[.7]),...gaps.map(g=>(at+=g)/width)]}
}
function peakChart({list,at,base,parts,value,top}){
 const {width,x}=peakPositions(list)
 const y=v=>100-100*Math.max(0,v)/top,place=(i,v)=>`--x:${x[i].toFixed(4)};top:${y(v).toFixed(2)}%`
 const drawn=parts.map((_,k)=>{
  const ridge=list.map((t,i)=>[x[i]*1000,y(sum(parts.slice(k).map(p=>Math.max(0,layerNet(t,p,base)))))*3])
  const line=ridge.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L')
  const foot=ridge[1]?0:(300-ridge[0][1])*.6,edge=(ridge[0][1]+foot).toFixed(1)
  return {ridge,line:'M'+line,area:`M-300 300V${edge}L${line}${foot?`L1300 ${edge}`:'H1300'}V300Z`,color:layerColor(list.find(t=>!legacyTYT(t))||list[0],parts[k])}
 })
 const ridge=drawn[0].ridge
 // A darker face on each summit turns the stacked areas into mountains.
 const faces=ridge.map((p,i)=>{
  const before=ridge[i-1],after=ridge[i+1]
  if(before&&before[1]<p[1]||after&&after[1]<p[1])return ''
  const n=after||(before?[p[0]+140,p[1]]:[p[0]+300,p[1]+(300-p[1])*.3]),w=n[0]-p[0],h=300-p[1]
  return 'M'+[p,n,[n[0]-w*.12,300],[p[0]+w*.34,300],[p[0]+w*[.02,.14][i%2],p[1]+h*.72],[p[0]+w*[.26,.3][i%2],p[1]+h*[.5,.42][i%2]],[p[0]+w*.03,p[1]+h*[.27,.2][i%2]]].map(c=>c.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z'
 }).join('')
 const svg=inner=>`<svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none">${inner}</svg>`
 // The selected date always shows; the others fill in from both ends where they fit.
 const dates=[at]
 for(const i of [0,list.length-1,...list.keys()])if(dates.every(n=>Math.abs(x[i]-x[n])*Math.max(width*40,260)>62))dates.push(i)
 return `<div class="peaks-inner" style="--w:${width.toFixed(2)};--hit:${(100/Math.max(4,list.length)).toFixed(1)}%">
  <div class="peaks-land">
   <div class="peaks-fill"><div>${svg(drawn.map((l,k)=>`<path d="${l.area}" fill="${l.color}" style="fill:color-mix(in srgb,${l.color} ${[52,46,42,40][k]||38}%,var(--rock))"/>`).join('')+`<path d="${faces}" fill="#0b0914" opacity=".24"/>`)}</div></div>
   <div class="peaks-lines">${svg(drawn.map((l,k)=>`<path d="${l.line}" fill="none" stroke="${l.color}" stroke-width="${k?2:2.5}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).reverse().join(''))}</div>
   <i class="peaks-now" style="${place(at,ridgeValue(list[at],parts,base))}"></i>
   ${list.map((t,i)=>`<button type="button" class="peak ${i===at?'on':''}" data-act="exam-pick:${esc(t.id)}" aria-pressed="${i===at}" aria-label="${esc(t.name+', '+fmt(t.d)+', '+netText(value(t))+' net')}" title="${esc(t.name+' · '+netText(value(t))+' net')}" style="--x:${x[i].toFixed(4)}"><i style="top:${y(ridgeValue(t,parts,base)).toFixed(2)}%"></i></button>`).join('')}
  </div>
  ${list.map((t,i)=>dates.includes(i)?`<span class="peaks-date ${i===at?'on':''}" style="--x:${x[i].toFixed(4)}">${esc(fmt(t.d,{day:'numeric',month:'short'}))}</span>`:'').join('')}
 </div>`
}
const ridgeValue=(t,parts,base)=>sum(parts.map(p=>Math.max(0,layerNet(t,p,base))))
function answerCounts(t,rows){
 const right=sum(rows.map(i=>rowsIn(t)[i][0])),wrong=sum(rows.map(i=>rowsIn(t)[i][1])),all=sum(rows.map(i=>schema(t)[i][1]))
 return `<span><b>${right}</b> doğru</span><span><b>${wrong}</b> yanlış</span><span><b>${all-right-wrong}</b> boş</span>`
}
const examRow=(t,value,delta,note='',on=false)=>`<button type="button" class="exam-row ${on?'on':''}" data-act="exam-open:${esc(t.id)}"><span class="grow"><b>${esc(t.name)}</b><small>${fmt(t.d,date(t.d).getFullYear()===date(now()).getFullYear()?undefined:{day:'numeric',month:'long',year:'numeric'})}${note}</small></span>${delta}<strong>${netText(value)}</strong></button>`
function topicPanel(list,courses){
 const {count,rows}=missTopics(list,courses),shown=list.slice(-8),last=list.at(-1)
 const pending=!last.miss?.length&&lostTotal(last)>0
 const mark=pending?btn('exam-topics:'+last.id,ic('plus')+(count?'Son denemenin konularını işaretle':'Konuları işaretle'),'soft exam-mark'):''
 const card=(head,body)=>`<section class="card">${title('Soru kaybettiğin konular',head)}${body}${mark}</section>`
 if(!rows.length){
  const part=partOf(last).map(i=>[schema(last)[i][0],net(rowsIn(last)[i])/schema(last)[i][1]]),low=Math.min(...part.map(x=>x[1]))
  return card('',`<p class="sub exam-hint">${count?'Son denemelerinde işaretlediğin konu yok.':'Denemende kaybettiğin soruların konularını işaretle, en çok zorlandıkların burada sıralansın.'}</p>`+
   (part.length>1&&!courses?`<p class="sub exam-hint">Son denemede net oranı en düşük ders · ${esc(part.filter(x=>x[1]===low).map(x=>x[0]).join(', '))}</p>`:''))
 }
 const visible=examView.topics?rows:rows.slice(0,6)
 return card(`<small>Son ${count} deneme</small>`,visible.map((x,i)=>{
  const plan=nextReview(x.s,x.name)
  const pips=shown.map(t=>{const n=x.by.get(t.id)||0;return `<i class="${n?'':t.miss?.length?'none':'blank'}" style="height:${n?Math.min(34,5+n*5):4}px"></i>`}).join('')
  return `<div class="miss-row" style="--c:${colors[x.s]}"><span class="miss-pips" aria-hidden="true">${pips}</span><span class="grow"><b>${esc(x.name)}</b><small>${subjects[x.s]} · ${x.lost} soru${plan?' · Tekrar '+(plan.d===now()?'bugün':fmt(plan.d,{day:'numeric',month:'short'})):''}</small></span>${
   plan?btn('topic:'+plan.id,ic('check')+'<span>Planlandı</span>','miss-plan planned',x.name+' tekrarını düzenle'):btn('exam-review:'+i,ic('tekrarlar')+'<span>Tekrar planla</span>','miss-plan soft',x.name+' için tekrar planla')}</div>`
 }).join('')+(rows.length>6?btn('exam-moretopics',examView.topics?'Daha az göster':'Diğer konular ('+(rows.length-6)+')','text'):''))
}
function tests(){
 const {names,tab,series,chosen,list}=examState()
 const heading=`<div class="row heading"><h1>Denemeler</h1>${plus('test','Deneme ekle')}</div>`
 const tabsHtml=`<div class="peaks-tabs">${names.map((name,i)=>`<button type="button" data-act="exam-tab:${i}" aria-pressed="${name===tab}">${name}</button>`).join('')}</div>`
 const others=db.tests.filter(t=>!inPlan(t)).sort((a,b)=>b.d.localeCompare(a.d))
 const outside=others.length?`<details class="card outside"><summary>Diğer alanlardaki denemeler (${others.length})</summary>${others.map(t=>examRow(t,score(t),'',' · '+esc(examTitle(t)))).join('')}</details>`:''
 if(!list.length){
  return heading+`<div class="stack"><section class="peaks-card peaks-empty" aria-label="Net gelişimi">${peakStars}<div class="peaks-top">${tabsHtml}</div>${planetMark()}
   <svg class="peaks-hills" aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="none"><path d="M0 150L170 92 300 140 470 60 640 126 790 84 1000 142V200H0Z"/><path d="M0 178L210 140 390 172 600 120 760 164 900 138 1000 160V200H0Z"/></svg>
   <p>${tab===branchTab?'Tek dersten girdiğin denemeler TYT ve AYT ortalamanı etkilemeden burada toplanır.':tab+' denemeni eklediğinde net grafiğin burada görünecek.'}</p></section>${outside}</div>`
 }
 const picker=tab===branchTab||series.length>1,focus=picker?-1:examView.focus
 const {base,opened,parts}=examLayers(list,focus)
 const value=t=>opened?layerNet(t,opened,base):score(t)
 const picked=list.findIndex(t=>t.id===examView.pick),at=picked<0?list.length-1:picked
 const cur=list[at],before=list[at-1],model=list.find(t=>!legacyTYT(t))||cur
 const courses=opened?[...new Set(opened[1].flatMap(i=>rowCourses(model,i)))]:null
 const about=opened?opened[0]:cur.own?cur.own.parts.length===1?ownLabel(cur.own.parts[0][0]):'bu derslere':tab===branchTab?chosen.name:tab
 const studied=before?studiedBetween(before,cur,courses||partOf(model).flatMap(i=>rowCourses(model,i))):0
 const goalType=!opened&&tab!==branchTab?chosen.key:'',target=goalType&&db.examGoals?.[goalType]||0
 const scores=list.map(value),best=Math.max(...scores)
 const top=Math.max(1,target,...scores)*(goalType&&!target?1.34:1.17),line=target?100-100*target/top:10
 // The goal label steps off its line when an early exam sits right behind it.
 const near=target?scores.slice(0,3).filter(v=>Math.abs(v-target)/top<.11):[]
 const side=near.length?Math.max(...near)<=target?'above':'below':''
 const drawn=tab+chosen.key+focus,fresh=examView.drawn!==drawn
 examView.drawn=drawn
 const legend=picker?series.map(x=>{
  const t=x===chosen?cur:x.list.at(-1),prev=x.list[x.list.indexOf(t)-1]
  return {act:'exam-series:'+x.key,on:x===chosen,name:x.name,color:colors[schema(t)[partOf(t)[0]][2]],net:score(t),max:sum(partOf(t).map(i=>schema(t)[i][1])),delta:prev?score(t)-score(prev):null}
 }):base.length>1?base.map((l,i)=>({act:'exam-focus:'+i,on:l===opened,name:l[0],color:layerColor(model,l),net:layerNet(cur,l,base),max:sum(l[1].map(r=>schema(model)[r][1])),delta:before?layerNet(cur,l,base)-layerNet(before,l,base):null})):[]
 const single=legacyTYT(cur)&&opened?[base.indexOf(opened)]:opened?opened[1]:partOf(cur)
 const detail=parts.length>1&&(opened||picker)?parts.map(p=>`<span>${dot(schema(model)[p[1][0]][2])}${esc(p[0])} <b>${netText(layerNet(cur,p,base))}</b></span>`).join(''):single.length===1||opened?answerCounts(cur,single):''
 const rows=[...list].reverse(),visible=examView.all?rows:rows.slice(0,8)
 return heading+`<div class="stack"><section class="peaks-card ${fresh?'fresh':''}" aria-label="Net gelişimi">${peakStars}
  <div class="peaks-top"><div class="peaks-sum"><button type="button" class="peaks-name" data-act="exam-open:${esc(cur.id)}"><span>${esc(cur.name)}, ${fmt(cur.d)}${opened?' · '+esc(opened[0]):''}</span>${ic('info')}</button>
   <div class="peaks-net"><strong>${netText(value(cur))}</strong><span>net</span>${before?netChange(value(cur)-value(before)):''}</div>
   <small>${studied?`Önceki denemeden sonra ${duration(studied)} ${esc(about)} çalıştın`:''}</small></div>${tabsHtml}</div>
  <div class="peaks">
   <div class="peaks-sky ${target&&best>=target?'reached':''}" aria-hidden="true" style="--goal:${line.toFixed(2)}%">${target?planetMark()+'<i></i>':''}</div>
   <div class="peaks-scroll">${peakChart({list,at,base,parts,value,top})}</div>
   ${goalType?`<button type="button" class="peaks-goal ${side}" data-act="exam-goal:${esc(goalType)}" style="top:calc((100% - 28px)*${(line/100).toFixed(4)})">${target?(best>=target?ic('check'):'')+'Hedef '+target:ic('goal')+'Hedef net belirle'}</button>`:''}
  </div>
  <div class="peaks-base">${legend.length?`<div class="peaks-legend" style="--cols:${Math.min(4,Math.max(3,legend.length))}">${legend.map(x=>`<button type="button" data-act="${esc(x.act)}" aria-pressed="${x.on}"><span><i style="background:${x.color}"></i>${esc(x.name)}</span><span><b>${netText(x.net)}</b><small>/ ${x.max}</small>${x.delta===null?'':netChange(x.delta)}</span></button>`).join('')}</div>`:''}
  ${detail?`<div class="peaks-detail">${detail}</div>`:''}</div></section>
  <div class="exam-cols">${topicPanel(list,courses)}
  <section class="card">${title('Tüm denemeler',list.length>1?`<small>Ortalama ${netText(Math.round(100*sum(scores)/scores.length)/100)}</small>`:'')}
  ${visible.map(t=>{const i=list.indexOf(t);return examRow(t,scores[i],i?netChange(scores[i]-scores[i-1]):'',list.length>1&&scores[i]===best?' · En iyi':'',i===at)}).join('')}
  ${rows.length>8?btn('exam-all',examView.all?'Daha az göster':'Tümünü göster ('+rows.length+')','text'):''}</section></div>${outside}</div>`
}
// Keep the horizontal position between redraws and bring the picked exam into view.
function bindExams(){
 const box=main.querySelector('.peaks-scroll')
 if(!box)return
 const saved=examView.scroll,key=examView.drawn
 box.scrollLeft=saved?.key===key?saved.left:box.scrollWidth
 const on=box.querySelector('.peak.on')
 if(on){
  const x=on.offsetLeft
  if(x<box.scrollLeft+16||x>box.scrollLeft+box.clientWidth-16)box.scrollLeft=x-box.clientWidth/2
 }
 const remember=()=>{examView.scroll={key,left:box.scrollLeft}}
 remember();box.onscroll=remember
}
function redrawExams(action){
 render()
 main.querySelector('[data-act="'+CSS.escape(action)+'"]')?.focus({preventScroll:true})
}
function examAct(a,k){
 const action=k===undefined?a:a+':'+k,view=examView
 if(a==='exam-open')return examSheet(k)
 if(a==='exam-topics')return markTopics(k)
 if(a==='exam-goal')return editExamGoal(k)
 if(a==='exam-review'){
  const {list,series,tab}=examState(),{base,opened}=examLayers(list,tab===branchTab||series.length>1?-1:view.focus)
  const model=list.find(t=>!legacyTYT(t))||list[0]
  const topic=missTopics(list,opened&&base.length>1?opened[1].flatMap(i=>rowCourses(model,i)):null).rows[+k]
  return topic&&edit('topic',null,{s:topic.s,name:topic.name,d:now()})
 }
 if(a==='exam-tab')Object.assign(view,{tab:examState().names[+k]||'',series:'',pick:'',focus:-1,all:false,topics:false})
 if(a==='exam-series')Object.assign(view,{series:k,pick:'',all:false,topics:false})
 if(a==='exam-focus')Object.assign(view,{focus:view.focus===+k?-1:+k,topics:false})
 if(a==='exam-pick')view.pick=k
 if(a==='exam-all')view.all=!view.all
 if(a==='exam-moretopics')view.topics=!view.topics
 redrawExams(action)
}
function showExam(t){
 Object.assign(examView,{tab:isBranch(t)?branchTab:paperName(t.type),series:seriesKey(t),pick:t.id})
}
function examSheet(id){
 const t=db.tests.find(x=>x.id===id)
 if(!t)return
 if(inPlan(t)){examView.pick=id;render()}
 const rows=schema(t),lost=lostTotal(t)
 dlg.innerHTML=title(esc(t.name),icon('close','close','Kapat'))+`<div class="exam-sheet"><div class="exam-sum"><strong>${netText(score(t))}</strong> net<small>${esc(examTitle(t))} · ${fmt(t.d,{day:'numeric',month:'long',year:'numeric'})}${legacyTYT(t)?' · Eski format':''}</small></div>
 <div class="details result">${partOf(t).map(i=>{
  const [label,max,s]=rows[i],[a,b]=rowsIn(t)[i]
  return `<div class="row"><b>${dot(s)}${label}</b><span>${a} D · ${b} Y · ${max-a-b} B</span><span>${netText(net([a,b]))} net</span></div>`
 }).join('')}</div>${t.miss?.length?`<div><b>Soru kaybettiğin konular</b><div class="exam-tags">${[...t.miss].sort((a,b)=>b.n-a.n).map(m=>`<span>${dot(m.s)}${esc(m.name)}${m.n>1?' <b>'+m.n+'</b>':''}</span>`).join('')}</div></div>`:''}${t.weak?'<p class="sub grow">'+esc(t.weak)+'</p>':''}
 <div class="row exam-tools">${lost?btn('exam-topics:'+t.id,t.miss?.length?'Konuları düzenle':'Konuları işaretle','soft'):''}${btn('test:'+t.id,ic('edit')+'Düzenle','soft')}</div></div>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function editExamGoal(type){
 if(!Object.hasOwn(exams,type))return
 const max=paperMax(type),old=db.examGoals?.[type],last=examSeries(paperName(type)).find(x=>x.key===type)?.list.at(-1)
 // Start slightly above the latest result; the student still chooses the number.
 const start=old||Math.min(max,Math.max(5,Math.ceil(((last?score(last):0)+4)/5)*5))
 modal(paperName(type)+' hedef neti',`<div class="net-goal"><button type="button" class="soft" data-step="-1" aria-label="Azalt">−</button><input name="net" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Hedef net" value="${start}"><button type="button" class="soft" data-step="1" aria-label="Artır">+</button></div><small class="net-goal-max">En fazla ${max} net</small>${old?'<button type="button" class="text" id="netGoalClear">Hedefi kaldır</button>':''}`,f=>{
  const goals={...db.examGoals}
  if(f.net){
   const n=Number(f.net)
   if(!Number.isSafeInteger(n)||n<1||n>max)return error('1 ile '+max+' arasında bir net gir.')
   goals[type]=n
  }else delete goals[type]
  db.examGoals=goals
  return f.net?'Hedef net kaydedildi':'Hedef net kaldırıldı'
 })
 const form=dlg.querySelector('form'),input=form.elements.net
 for(const button of form.querySelectorAll('[data-step]'))button.onclick=()=>{input.value=Math.min(max,Math.max(1,(Number(input.value)||0)+Number(button.dataset.step)))}
 input.oninput=()=>{input.value=input.value.replace(/\D/g,'')}
 const clear=form.querySelector('#netGoalClear')
 if(clear)clear.onclick=()=>{input.value='';form.querySelector('.primary').click()}
}

// `start` carries the unsaved name and date back from the kind editor.
function editTest(o,put,remove,start={}){
 const lang=o.type?o.lang:db.lang,fixed=!!o.type,state=fixed?null:examState(),choices=fixed?[]:partChoices()
 const shape=()=>({...o,type,lang,own})
 const rowsOf=(type,part)=>{const rows=schema(shape());return (part||rows.map((_,i)=>i)).map(i=>[...rows[i],i])}
 const variants=tab=>examOrder().filter(type=>paperName(type)===tab)
 const drafts=new Map(),slot=()=>own?kitKey(own.id,own.parts):type+'|'+(part||'')
 let moved=0,tab=fixed?'':state.tab,type,part=null,own=o.own||null,d=start.d||o.d||now(),month=periodStart(1,d)
 function choose(name){
  tab=name
  if(tab===branchTab){
   const used=newest(db.tests.filter(t=>isBranch(t)&&inPlan(t))),wanted=state.tab===branchTab?state.chosen?.key:used&&seriesKey(used)
   pick(choices.find(x=>start.kit?x.own?.id===start.kit:x.key===wanted)||choices[0])
  }else{type=variants(tab).includes(state.chosen?.key)?state.chosen.key:variants(tab).includes(kind)?kind:variants(tab)[0];part=null;own=null}
 }
 function pick(x){type=x.type||'TYT';part=x.part||null;own=x.own||null}
 if(fixed){type=o.type;part=o.part||null;drafts.set(slot(),new Map(rowsOf(type,part).map(([,,,i])=>[i,rowsIn(o)[i].map(String)])))}
 else choose(start.kit?branchTab:state.names.includes(tab)?tab:'TYT')
 const segment=(list,on,key)=>`<div class="exam-choice" role="group">${list.map(([value,label])=>`<button type="button" data-${key}="${esc(value)}" aria-pressed="${value===on}">${esc(label)}</button>`).join('')}</div>`
 dlg.innerHTML=`<form class="exam-entry" novalidate>${title(remove?'Denemeyi düzenle':'Yeni deneme',icon('close','close','Kapat'))}
  <div id="examKind"></div>
  <div class="exam-meta"><label>Deneme adı<input name="name" maxlength="100" autocomplete="off" value="${esc(start.name||o.name||'')}"></label>
  <div class="exam-date"><span id="examDateLabel">Tarih</span><div><button type="button" data-day="-1" aria-label="Önceki gün">‹</button><button type="button" id="examDate" aria-expanded="false" aria-describedby="examDateLabel"></button><button type="button" data-day="1" aria-label="Sonraki gün">›</button></div></div></div>
  <div id="examCalendar" hidden></div>
  <div id="examRows"></div><p id="error" class="red" role="alert" hidden></p>
  <div class="exam-dock"><div class="grow" aria-live="polite"><strong id="live-net"></strong><small id="exam-info"></small></div>${remove?btn('del:'+remove,'Sil','red'):''}<button class="primary">Kaydet</button></div></form>`
 const form=dlg.querySelector('form'),name=form.elements.name
 const values=()=>{if(!drafts.has(slot()))drafts.set(slot(),new Map());return drafts.get(slot())}
 const read=i=>(values().get(i)||['','']).map(Number)
 const sameKind=()=>db.tests.filter(t=>own?t.own&&seriesKey(t)===slot():!t.own&&t.type===type&&(t.part||'').toString()===(part||'').toString())
 const kindName=()=>own?examTitle({own}):part?partName(type,part):paperName(type)
 const autoName=()=>kindName()+(/deneme/i.test(kindName())?' ':' denemesi ')+(sameKind().length+1)
 const kitEditor=id=>editKit(id,kit=>editTest(o,put,remove,{kit:kit||own?.id,name:name.value,d}))
 function drawKind(){
  const holder=$('#examKind')
  if(fixed){holder.innerHTML=`<small class="exam-fixed">${esc(kindName())}${legacyTYT(o)?' · Bu denemenin Sosyal ve Fen sonuçları toplu kaydedilmiş.':''}</small>`;return}
  const more=tab===branchTab?`<div class="exam-parts">${choices.map(x=>`<button type="button" data-part="${esc(x.key)}" aria-pressed="${own?x.own?.id===own.id:x.part?.join()===part?.join()}">${dot(x.s)}${esc(x.name)}</button>`).join('')}<button type="button" class="exam-new" data-new>${ic('plus')}Kendin oluştur</button></div>${own?`<div class="row exam-kit"><small>${esc(own.parts.map(([s,max])=>ownLabel(s)+(ownTopics({own},s)?', '+ownTopics({own},s).length+' konu, ':' ')+max+' soru').join(' · '))}</small><button type="button" class="text" data-kit>Düzenle</button></div>`:''}`:
   variants(tab).length>1?segment(variants(tab).map(x=>[x,variantName[x]]),type,'variant'):''
  holder.innerHTML=segment(state.names.map(x=>[x,x]),tab,'tab')+more
  for(const b of holder.querySelectorAll('button'))b.onclick=()=>{
   if('new' in b.dataset)return kitEditor()
   if('kit' in b.dataset)return kitEditor(own.id)
   if(b.dataset.tab)choose(b.dataset.tab)
   else if(b.dataset.variant)type=b.dataset.variant
   else pick(choices.find(x=>x.key===b.dataset.part))
   const [attr,value]=Object.entries(b.dataset)[0]
   draw()
   holder.querySelector('[data-'+attr+'="'+CSS.escape(value)+'"]')?.focus({preventScroll:true})
  }
 }
 function drawDate(){
  $('#examDate').textContent=fmt(d,{day:'numeric',month:'long',weekday:'short',...(date(d).getFullYear()===date(now()).getFullYear()?{}:{year:'numeric'})})
  form.querySelector('[data-day="1"]').disabled=d>=now()
  form.querySelector('[data-day="-1"]').disabled=d<='2020-01-01'
  const box=$('#examCalendar')
  if(box.hidden)return
  const cal=calendar(1,month)
  box.innerHTML=`<div class="calendar-nav"><button type="button" class="soft" data-month="-1" aria-label="Önceki ay" ${cal.from<='2020-01-01'?'disabled':''}>‹</button><b>${esc(cal.label)}</b><button type="button" class="soft" data-month="1" aria-label="Sonraki ay" ${cal.next>now()?'disabled':''}>›</button></div><div class="planner-days review-days">${['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(x=>'<span class="planner-weekday">'+x+'</span>').join('')}${'<span aria-hidden="true"></span>'.repeat((date(cal.from).getDay()+6)%7)}${cal.dates.map(x=>`<button type="button" class="review-day planner-day ${x===d?'selected':''} ${x===now()?'today':''}" data-date="${x}" aria-pressed="${x===d}" aria-label="${esc(fmt(x,{day:'numeric',month:'long',year:'numeric'}))}" ${x>now()?'disabled':''}>${date(x).getDate()}</button>`).join('')}</div>`
  for(const b of box.querySelectorAll('[data-month]'))b.onclick=()=>{month=periodStart(1,month,+b.dataset.month);drawDate()}
  for(const b of box.querySelectorAll('[data-date]'))b.onclick=()=>{d=b.dataset.date;box.hidden=true;$('#examDate').setAttribute('aria-expanded','false');drawDate();$('#examDate').focus()}
 }
 function refresh(){
  const rows=rowsOf(type,part)
  let over='',filled=false,total=0
  for(const [label,max,,i] of rows){
   const [a,b]=read(i),left=max-a-b,empty=!values().get(i)?.some(Boolean),row=form.querySelector('[data-row="'+i+'"]')
   if(left<0)over=over||label
   if(a||b)filled=true
   total+=net([a,b])
   row.classList.toggle('over',left<0)
   row.querySelector('small').textContent=left<0?max+' soruyu aşıyor':empty?max+' soru':left+' boş'
   row.querySelector('strong').textContent=empty?'–':netText(net([a,b]))
   const [right,wrong]=row.querySelectorAll('.exam-bar i')
   right.style.width=Math.min(100,100*a/max)+'%';wrong.style.width=Math.min(100,100*b/max)+'%'
  }
  const before=fixed?null:sameKind().filter(t=>t.d<=d).sort((x,y)=>x.d.localeCompare(y.d)).at(-1)
  $('#live-net').textContent=netText(total)+' net'
  $('#exam-info').textContent=over?over+' soru sınırı aşıldı':filled&&before?'Son denemene göre '+signedNet(total-score(before)):'Her 4 yanlış 1 doğruyu götürür'
  $('.exam-dock').classList.toggle('over',!!over)
 }
 function draw(){
  const rows=rowsOf(type,part)
  drawKind()
  name.placeholder=o.name||autoName()
  const hints=[!own&&rows.some(([l])=>l.includes('Matematik'))&&(part?'Denemende geometri varsa matematiğe ekle.':'Geometriyi matematiğe ekle.'),rows.some(([,,s])=>s===23||s===36)&&'Din dersinden muafsan o satıra ek felsefe sonucunu yaz.'].filter(Boolean).join(' ')
  $('#examRows').innerHTML=`<div class="exam-line exam-head"><span>Ders</span><span>Doğru</span><span>Yanlış</span><span>Net</span></div>${rows.map(([label,max,s,i])=>{
   const input=(j,what)=>`<input data-cell="${i}:${j}" inputmode="numeric" enterkeyhint="next" autocomplete="off" maxlength="${Math.max(2,String(max).length)}" placeholder="0" aria-label="${esc(label+' '+what)}" value="${esc(values().get(i)?.[j]||'')}">`
   return `<div class="exam-entry-row" data-row="${i}" style="--c:${colors[s]}"><div class="exam-line"><span><b>${esc(label)}</b><small></small></span>${input(0,'doğru')}${input(1,'yanlış')}<strong></strong></div><div class="exam-bar" aria-hidden="true"><i></i><i></i></div></div>`
  }).join('')}${hints?'<small class="exam-hint">'+hints+'</small>':''}`
  const cells=[...form.querySelectorAll('[data-cell]')],move=(cell,n)=>cells[cells.indexOf(cell)+n]?.focus()
  for(const cell of cells){
   const [i,j]=cell.dataset.cell.split(':').map(Number),max=schema(shape())[i][1],digits=Math.max(2,String(max).length)
   cell.onfocus=()=>cell.select()
   cell.oninput=()=>{
    const v=cell.value=cell.value.replace(/\D/g,''),row=[...(values().get(i)||['',''])]
    row[j]=v;values().set(i,row);$('#error').hidden=true;refresh()
    // Continue with the next box once no further digit can fit.
    const room=max-(j?Number(row[0])||0:0)
    if(v&&Number(v)<=room&&(v.length===digits||Number(v)===0||Number(v)*10>room)){move(cell,1);moved=Date.now()}
   }
   cell.onkeydown=e=>{
    // Enter or Tab right after an automatic step would skip a box.
    const again=(e.key==='Enter'||e.key==='Tab'&&!e.shiftKey)&&Date.now()-moved<450
    moved=0
    if(again)return e.preventDefault()
    if(e.key==='Enter'&&cell!==cells.at(-1)){e.preventDefault();move(cell,1)}
    if(e.key==='Backspace'&&!cell.value){e.preventDefault();move(cell,-1)}
   }
  }
  refresh()
 }
 for(const b of form.querySelectorAll('[data-day]'))b.onclick=()=>{d=add(d,+b.dataset.day);month=periodStart(1,d);drawDate();refresh()}
 $('#examDate').onclick=()=>{
  const box=$('#examCalendar');box.hidden=!box.hidden;month=periodStart(1,d)
  $('#examDate').setAttribute('aria-expanded',String(!box.hidden));drawDate()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const picked=rowsOf(type,part),rows=schema(shape()).map((_,i)=>picked.some(r=>r[3]===i)?read(i):[0,0])
  const bad=picked.find(([,max,,i])=>sum(rows[i])>max)
  if(bad){form.querySelector('[data-cell="'+bad[3]+':0"]').focus();return error('Doğru ve yanlış toplamı soru sayısını aşıyor.')}
  if(!rows.flat().some(Boolean))return error('En az bir dersin sonucunu gir.')
  const data={type,rows:own?exams.TYT.map(()=>[0,0]):rows,name:name.value.trim()||o.name||autoName(),d,weak:o.weak||'',lang:type==='YDT'?lang:null,...(part?{part}:{}),...(own?{own:{id:own.id,name:kindName(),parts:own.parts,rows,...(own.topics?{topics:own.topics}:{}),...(own.counts?{counts:own.counts}:{})}}:{})}
  if(o.miss)data.miss=trimMiss({...data,miss:o.miss})
  if(own){data.miss=markSingles(data);if(!data.miss.length)delete data.miss}
  if(!part&&!own&&examOrder().includes(type))kind=type
  put(data)
  const saved=remove?o:db.tests.at(-1)
  if(inPlan(saved))showExam(saved)
  save();render();toast(netText(score(saved))+' net kaydedildi')
  if(!remove&&partOf(saved).some(i=>lostIn(saved,i)>0&&!singleTopic(saved,i)))return markTopics(saved.id,true)
  dlg.close()
 }
 draw();drawDate()
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
// An exam kind of the student's own: a name, its subjects and their question
// counts. A subject can also be built from topics, each with its own count.
// Saved exams keep a copy, so editing or deleting the kind never changes them.
function editKit(id,done){
 const old=id&&db.examKits?.[id],used=!!old&&db.tests.some(t=>t.own?.id===id),order=groups().flatMap(([,ids])=>ids)
 const usual=s=>s===geometryId?10:Object.values(exams).flat().find(r=>r[2]===s)?.[1]||20
 const parts=new Map(old?.parts),open=new Set()
 const topics=new Map()
 for(const [s,max] of old?.parts||[])for(const [i,name] of (old.topics?.[s]||[]).entries()){
  const mine=topics.get(s)||new Map(),now=topicName(name)
  topics.set(s,mine.set(now,(mine.get(now)||0)+(old.counts?.[s]?.[i]||Math.max(1,Math.floor(max/old.topics[s].length)))))
 }
 const chosen=s=>topics.get(s)||new Map(),asked=s=>chosen(s).size?sum([...chosen(s).values()]):parts.get(s)
 // Keep a chosen topic visible even if the catalogue drops it later.
 const kept=new Map([...topics].map(([s,mine])=>[s,[...mine.keys()]])),topicsFor=s=>[...new Set([...topicList(s),...(kept.get(s)||[])])]
 dlg.innerHTML=`<form class="exam-entry" novalidate><div class="row title kit-title"><button type="button" class="ghost" id="kitBack" aria-label="Denemeye dön">‹</button><h2 class="grow">${old?'Deneme türünü düzenle':'Kendi denemeni oluştur'}</h2></div>
  <div class="exam-meta kit-name"><label>Adı<input name="name" maxlength="40" autocomplete="off" placeholder="Sayılar, ilk 12 konu…" value="${esc(old?.name||'')}"></label></div>
  ${used?'':`<div>${groups().map(([label,ids])=>`<small class="kit-group">${label==='TYT/AYT'?'TYT ve AYT':label}</small><div class="exam-parts">${ids.map(s=>`<button type="button" data-course="${s}">${dot(s)}${esc(courseName(s))}</button>`).join('')}</div>`).join('')}</div>`}
  <div id="kitCounts"></div><p id="error" class="red" role="alert" hidden></p>
  <div class="exam-dock"><div class="grow" aria-live="polite"><strong id="kitTotal"></strong><small>${used?'Değişiklik yeni denemelerde geçerli olur':'Her 4 yanlış 1 doğruyu götürür'}</small></div>${old?'<button type="button" class="red" id="kitDelete">Sil</button>':''}<button class="primary">${old?'Kaydet':'Oluştur'}</button></div></form>`
 const form=dlg.querySelector('form'),name=form.elements.name
 // A stepper row; the subject has one until its topics carry the counts.
 const stepper=(label,n,key,value)=>`<button type="button" class="soft" data-by="-1" aria-label="${esc(label)} azalt">−</button><input inputmode="numeric" maxlength="3" autocomplete="off" aria-label="${esc(label)} soru sayısı" data-${key}="${value}" value="${n}"><button type="button" class="soft" data-by="1" aria-label="${esc(label)} artır">+</button>`
 function draw(){
  for(const b of form.querySelectorAll('[data-course]'))b.setAttribute('aria-pressed',String(parts.has(+b.dataset.course)))
  const list=[...parts.keys()].sort((a,b)=>order.indexOf(a)-order.indexOf(b))
  $('#kitCounts').innerHTML=list.length?`<small class="kit-group">Soru sayısı</small>${list.map(s=>{
   const all=topicsFor(s),mine=chosen(s),label=ownLabel(s)
   return `<section class="kit-course" data-s="${s}"><div class="exam-count"><span>${dot(s)}${esc(label)}</span>${mine.size?`<strong>${asked(s)} soru</strong>`:stepper(label,parts.get(s),'whole',s)}</div>${all.map((x,i)=>mine.has(x)?`<div class="exam-count kit-topic"><span>${esc(x)}</span>${stepper(x,mine.get(x),'topic',i)}</div>`:'').join('')}${all.length?`<button type="button" class="text kit-scope" data-scope aria-expanded="${open.has(s)}">${open.has(s)?'Konuları kapat':ic('plus')+'Konu ekle'}</button>${open.has(s)?`<div class="exam-parts">${all.map((x,i)=>`<button type="button" data-add="${i}" aria-pressed="${mine.has(x)}">${esc(x)}</button>`).join('')}</div>`:''}`:''}</section>`
  }).join('')}`:'<small>Denemede hangi dersler varsa seç.</small>'
  for(const row of form.querySelectorAll('[data-s]')){
   const s=+row.dataset.s,all=topicsFor(s)
   // A new topic row must not push the list away from the student's finger.
   const again=query=>{
    const find=()=>form.querySelector(`[data-s="${s}"] ${query}`),top=find()?.getBoundingClientRect().top
    draw()
    const button=find()
    button?.focus({preventScroll:true})
    if(button)dlg.scrollTop+=button.getBoundingClientRect().top-top
   }
   for(const input of row.querySelectorAll('.exam-count input')){
    const name=all[input.dataset.topic],get=()=>name?chosen(s).get(name):parts.get(s)
    const set=n=>{
     if(name)chosen(s).set(name,Math.min(120,Math.max(1,n)));else parts.set(s,Math.min(120,Math.max(1,n)))
     $('#error').hidden=true;total()
    }
    input.onfocus=()=>input.select()
    input.oninput=()=>{input.value=input.value.replace(/\D/g,'');if(Number(input.value))set(Number(input.value))}
    input.onblur=()=>{input.value=get()}
    for(const b of input.parentElement.querySelectorAll('[data-by]'))b.onclick=()=>{
     // One question less than one takes the topic out of the exam.
     if(name&&b.dataset.by==='-1'&&get()===1){chosen(s).delete(name);return again('[data-scope]')}
     set(get()+Number(b.dataset.by));input.value=get()
    }
   }
   const scope=row.querySelector('[data-scope]')
   if(scope)scope.onclick=()=>{if(!open.delete(s))open.add(s);again('[data-scope]')}
   for(const b of row.querySelectorAll('[data-add]'))b.onclick=()=>{
    const mine=chosen(s),x=all[+b.dataset.add]
    if(!mine.delete(x))mine.set(x,[...mine.values()].at(-1)||3)
    topics.set(s,mine);$('#error').hidden=true;again('[data-add="'+b.dataset.add+'"]')
   }
  }
  total()
 }
 function total(){
  $('#kitTotal').textContent=sum([...parts.keys()].map(asked))+' soru'
  for(const s of parts.keys())if(chosen(s).size)form.querySelector('[data-s="'+s+'"] strong').textContent=asked(s)+' soru'
 }
 for(const b of form.querySelectorAll('[data-course]'))b.onclick=()=>{
  const s=+b.dataset.course
  if(parts.delete(s)){topics.delete(s);open.delete(s)}else parts.set(s,usual(s))
  $('#error').hidden=true;draw()
 }
 name.oninput=()=>{$('#error').hidden=true}
 $('#kitBack').onclick=()=>done()
 const remove=$('#kitDelete')
 if(remove)remove.onclick=()=>{
  if(!remove.dataset.sure){remove.dataset.sure='1';remove.textContent='Emin misin? Sil';return}
  const kits={...db.examKits};delete kits[id]
  db.examKits=kits;save();render();toast(used?'Tür silindi, eski denemelerin duruyor':'Tür silindi');done()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const title=name.value.trim(),same=x=>simpleText(x)===simpleText(title)
  if(!title){name.focus();return error('Denemene bir ad ver.')}
  if([...readyParts.map(([x])=>x),...Object.entries(db.examKits||{}).filter(([k])=>k!==id).map(([,kit])=>kit.name)].some(same)){name.focus();return error('Bu adda bir deneme zaten var.')}
  if(!parts.size)return error('En az bir ders seç.')
  const key=id||crypto.randomUUID()
  const list=[...parts.keys()].sort((a,b)=>order.indexOf(a)-order.indexOf(b)).map(s=>[s,asked(s)])
  if(list.some(([,n])=>n>120))return error('Bir derste en fazla 120 soru olabilir.')
  const scoped=list.filter(([s])=>chosen(s).size).map(([s])=>[s,topicsFor(s).filter(x=>chosen(s).has(x))])
  const scope=scoped.length?{topics:Object.fromEntries(scoped),counts:Object.fromEntries(scoped.map(([s,names])=>[s,names.map(x=>chosen(s).get(x))]))}:{}
  db.examKits={...db.examKits,[key]:{name:title,parts:list,...scope}}
  save();render();toast(old?'Deneme türü güncellendi':title+' eklendi');done(key)
 }
 draw();dlg.scrollTop=0
}
// Results are already saved here. Marking topics is optional and also kept when
// the dialog is closed with Escape or the close button.
function markTopics(id,justSaved=false){
 const t=db.tests.find(x=>x.id===id)
 if(!t)return
 const keyOf=m=>m.s+':'+m.name,counts=new Map((t.miss||[]).map(m=>[keyOf(m),m.n])),open=new Set()
 const seen=new Map()
 for(const x of db.tests)if(x!==t)for(const m of x.miss||[])seen.set(keyOf(m),(seen.get(keyOf(m))||0)+m.n)
 const groups=partOf(t).map(i=>{
  const courses=rowCourses(t,i),chosen=ownTopics(t,schema(t)[i][2]),counts=t.own?.counts?.[schema(t)[i][2]],topics=courses.flatMap(s=>(chosen||topicList(s)).map((name,n)=>({s,name,max:counts?.[n]})))
  // Keep a marked topic visible even if the catalogue renames it later.
  for(const m of t.miss||[])if(courses.includes(m.s)&&!topics.some(x=>keyOf(x)===keyOf(m)))topics.push({s:m.s,name:m.name})
  return {i,label:schema(t)[i][0],s:schema(t)[i][2],lost:lostIn(t,i),topics,brief:chosen?14:8}
 }).filter(g=>g.lost>0&&g.topics.length).sort((a,b)=>b.lost-a.lost)
 const done=g=>sum(g.topics.map(x=>counts.get(keyOf(x))||0))
 dlg.innerHTML=`<div class="exam-entry exam-topics">${title('Kaybettiğin sorular hangi konulardan?',icon('close','close','Kapat'))}<p class="sub">Her soru için konuya bir kez dokun.${justSaved?' İstersen atla.':''}</p>
  ${groups.map((g,n)=>`<section data-group="${n}" style="--c:${colors[g.s]}"></section>`).join('')}
  <div class="exam-dock"><div class="grow"><strong>${netText(score(t))} net</strong><small>${justSaved?'Kaydedildi':esc(t.name)}</small></div><button type="button" class="primary" id="topicsDone"></button></div></div>`
 function draw(n){
  const g=groups[n],used=done(g),all=open.has(n)
  const ranked=[...g.topics].sort((a,b)=>(seen.get(keyOf(b))||0)-(seen.get(keyOf(a))||0))
  const first=new Set(ranked.slice(0,g.topics.length<=g.brief?g.brief:6)),shown=all?g.topics:[...ranked.filter(x=>first.has(x)),...g.topics.filter(x=>!first.has(x)&&counts.get(keyOf(x)))]
  const chip=x=>{
   const c=counts.get(keyOf(x))||0,at=g.topics.indexOf(x)
   return `<span class="topic-chip ${c?'on':''}">${c?`<button type="button" data-less="${at}" aria-label="${esc(x.name)} bir azalt">−</button>`:''}<button type="button" data-more="${at}" ${used>=g.lost||c>=x.max?'disabled':''} ${c?`aria-label="${esc(x.name)}, ${c} soru"`:''}>${esc(x.name)}${c?' <b>'+c+(x.max?'/'+x.max:'')+'</b>':''}</button></span>`
  }
  const split=all&&g.topics.some(x=>x.s===geometryId)&&g.s!==geometryId
  dlg.querySelector('[data-group="'+n+'"]').innerHTML=`<div class="row"><h3><i class="dot"></i>${esc(g.label)}</h3><small aria-live="polite">${used} / ${g.lost} soru</small></div><div class="topic-chips">${split?shown.filter(x=>x.s!==geometryId).map(chip).join('')+'<small>Geometri</small>'+shown.filter(x=>x.s===geometryId).map(chip).join(''):shown.map(chip).join('')}${first.size<g.topics.length?`<button type="button" class="text" data-all>${all?'Daha az':'Tüm konular'}</button>`:''}</div>`
  $('#topicsDone').textContent=sum(groups.map(done))?'Bitir':justSaved?'Atla':'Kapat'
 }
 groups.forEach((_,n)=>draw(n))
 for(const section of dlg.querySelectorAll('[data-group]'))section.onclick=e=>{
  const button=e.target.closest('button'),n=+section.dataset.group
  if(!button)return
  const more=button.dataset.more,less=button.dataset.less,topic=groups[n].topics[more??less]
  if(topic)counts.set(keyOf(topic),(counts.get(keyOf(topic))||0)+(more!==undefined?1:-1))
  else if(!open.delete(n))open.add(n)
  draw(n)
  const again=topic?section.querySelector('[data-less="'+less+'"]')||section.querySelector('[data-more="'+(more??less)+'"]'):section.querySelector('[data-all]')
  ;(again?.disabled?section.querySelector('[data-less="'+more+'"]'):again)?.focus({preventScroll:true})
 }
 $('#topicsDone').onclick=()=>dlg.close()
 dlg.addEventListener('close',()=>{
  const row=db?.tests.find(x=>x.id===id)
  if(!row)return
  const miss=groups.flatMap(g=>g.topics.map(x=>({s:x.s,name:x.name,n:counts.get(keyOf(x))||0}))).filter(m=>m.n)
  const text=list=>list.map(m=>keyOf(m)+':'+m.n).sort().join('|')
  if(text(miss)===text(row.miss||[]))return
  if(miss.length)row.miss=miss;else delete row.miss
  save();render();toast(miss.length?'Konular kaydedildi':'Konu işaretleri kaldırıldı')
 },{once:true})
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
