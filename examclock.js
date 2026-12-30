'use strict'
// An exam solved against the clock. It runs on the ordinary timer: it survives a
// reload, reaches the other devices and counts as study time like any session.
// `db.timer.exam` says which exam it is and how many minutes it has. Every part of
// the timer names a block of the exam by its first subject.
const clockShape=x=>({type:x.type,lang:x.lang,rows:exams[x.type].map(()=>[0,0]),...(x.part?{part:x.part}:{}),...(x.own?{own:{...x.own,rows:x.own.parts.map(()=>[0,0])}}:{}),...(x.spent?{spent:x.spent}:{})})
const clockValid=x=>!!x&&typeof x==='object'&&Object.hasOwn(exams,x.type)&&(x.type!=='YDT'||langs.includes(x.lang))&&(x.own==null||Array.isArray(x.own.parts))&&examValid(clockShape(x))
// Solved exams wait here until their result is entered; the study time is already saved.
const examsSolvedValid=list=>Array.isArray(list)&&new Set(list.map(x=>x?.id)).size===list.length&&list.every(x=>clockValid(x)&&kitIdValid(x.id)&&!!x.spent)
const clockExam=(t=db.timer)=>active(t)&&clockValid(t.exam)?t.exam:null
function clockBlocks(exam){
 const shape=clockShape(exam),rows=schema(shape)
 return examLayers([shape]).base.map(layer=>({name:layer[0],s:rows[layer[1][0]][2],color:layerColor(shape,layer),rows:layer[1].map(i=>rows[i])}))
}
// The time of a block goes to its subjects by their number of questions.
function blockSubjects(exam,parts){
 const blocks=clockBlocks(exam),out=new Map()
 for(const [s,ms] of parts){
  const rows=blocks.find(b=>b.s===s)?.rows||[['',1,s]]
  timeShares(ms,rows.map(r=>r[1])).forEach((n,i)=>{if(n)out.set(rows[i][2],(out.get(rows[i][2])||0)+n)})
 }
 return [...out]
}
// The blocks in the order they were solved, each with its milliseconds.
function clockLaps({parts,start,s}){
 const laps=[]
 for(const [a,b,k=s] of [...parts,...(start?[[start,Math.max(start,Date.now()),s]]:[])])if(laps.at(-1)?.[0]===k)laps.at(-1)[1]+=b-a;else laps.push([k,b-a])
 return laps
}
const clockSpent=laps=>laps.reduce((map,[s,ms])=>({...map,[s]:(map[s]||0)+ms}),{})
const clockText=ms=>digital(Math.max(0,ms)).replace(/^00:/,'').replace(/^0(?=\d:\d\d:)/,'')

const usualMinutes=({type,own,part})=>own?Math.max(5,5*Math.round(sum(own.parts.map(p=>p[1]))*.3)):part?{Türkçe:45,Matematik:75,Sosyal:20}[readyParts.find(([,rows])=>rows.join()===part.join())?.[0]]||25:{TYT:165,YDT:120}[type]||180
function startExam(kit){
 if(active()){toast('Önce açık oturumunu bitir');return finishTimer()}
 const {tab,chosen}=examState()
 const kinds=[...examOrder().map(type=>({type,name:paperName(type)+(type.startsWith('AYT')&&!db.track?' '+variantName[type]:''),key:type})),...partChoices()]
 let kind=kinds.find(x=>kit?x.own?.id===kit:x.key===(chosen?.key||tab))||kinds.find(x=>paperName(x.type||'')===tab)||kinds[0],min
 dlg.innerHTML=`${title('Deneme çöz',icon('close','close','Kapat'))}<div class="solve-start"><div class="exam-parts">${kinds.map((x,i)=>`<button type="button" data-kind="${i}">${esc(x.name)}</button>`).join('')}<button type="button" class="exam-new" data-new>${ic('plus')}Kendin oluştur</button></div>
  <div class="solve-min"><button type="button" class="soft" data-by="-5" aria-label="5 dakika azalt">−</button><div aria-live="polite"><strong></strong><small>dakika</small></div><button type="button" class="soft" data-by="5" aria-label="5 dakika artır">+</button></div>
  <button type="button" class="primary" id="solveStart">Başlat</button></div>`
 const show=()=>{dlg.querySelector('.solve-min strong').textContent=min}
 function pick(x){
  kind=x;min=+habit('exam-min:'+x.key)||usualMinutes(x)
  for(const b of dlg.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(kinds[b.dataset.kind]===x))
  show()
 }
 for(const b of dlg.querySelectorAll('[data-kind]'))b.onclick=()=>pick(kinds[b.dataset.kind])
 for(const b of dlg.querySelectorAll('[data-by]'))b.onclick=()=>{min=Math.min(300,Math.max(5,min+Number(b.dataset.by)));show()}
 dlg.querySelector('[data-new]').onclick=()=>editKit(undefined,startExam)
 $('#solveStart').onclick=()=>{
  const {key,name,type='TYT',part,own}=kind,exam={type,min,...(type==='YDT'?{lang:db.lang||12}:{}),...(part?{part}:{}),...(own?{own}:{})}
  habit('exam-min:'+key,min)
  db.timer={s:clockBlocks(exam)[0].s,start:Date.now(),parts:[],exam}
  examView.away=false
  dlg.close();save();render();window.scrollTo(0,0);main.scrollTop=0
  pwaTimerStateChanged();groupsPresenceChanged()
 }
 pick(kind)
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
// The planet crosses the sky once per exam and leaves the colours of the solved blocks behind.
function clockView(exam){
 const t=db.timer,blocks=clockBlocks(exam),arc='M18 196A162 162 0 0 1 342 196'
 return `<section class="solve">
  <svg class="solve-hills" aria-hidden="true" viewBox="0 0 400 300" preserveAspectRatio="none"><path d="M0 110L70 46 128 96 204 20 282 92 336 52 400 104V300H0Z"/><path d="M0 170L84 112 160 164 246 100 318 156 400 118V300H0Z"/></svg>
  <div class="row title"><h1>${esc(examLabel(clockShape(exam)))}</h1>${icon('exam-away','down','Küçült')}</div>
  <div class="solve-sky"><svg viewBox="0 0 360 214" aria-hidden="true"><path class="solve-way" d="${arc}"/><g class="solve-laps"></g></svg>${planetMark()}
   <div class="solve-time" role="timer"><strong></strong><small></small></div></div>
  ${blocks.length>1?`<div class="solve-parts" role="group" aria-label="Çözdüğün ders" style="--cols:${blocks.length===3||blocks.length>4?3:2};--wide:${blocks.length<7?blocks.length:Math.ceil(blocks.length/2)}">${blocks.map(b=>`<button type="button" data-act="exam-part:${b.s}" aria-pressed="${b.s===t.s}" style="--c:${b.color}"><span>${esc(b.name)}</span><b></b></button>`).join('')}</div>`:''}
  <div class="solve-foot">${btn('start',t.start?ic('pause')+'Duraklat':ic('play')+'Devam et')}${btn('finish','Bitir','primary')}</div></section>`
}
// Away from the clock, and after an exam until its result is there.
const clockBar=exam=>`<button type="button" class="solve-bar" data-act="exam-clock"><span class="grow"><b>${esc(examLabel(clockShape(exam)))}</b><small>${db.timer.start?'Sürüyor':'Duraklatıldı'}</small></span><strong></strong>${ic('next')}</button>`
const solvedRows=()=>(db.examsSolved||[]).filter(clockValid).map(x=>`<button type="button" class="solve-bar" data-act="exam-result:${esc(x.id)}"><span class="grow"><b>${esc(examLabel(clockShape(x)))}</b><small>${x.d===now()?'Bugün':fmt(x.d)}, ${duration(sum(Object.values(x.spent)))}</small></span><span>Sonucunu gir</span>${ic('next')}</button>`).join('')
let clockOver=true
function clockTick(){
 const exam=page==='denemeler'&&clockExam()
 if(!exam)return
 const laps=clockLaps(db.timer),spent=sum(laps.map(l=>l[1])),whole=exam.min*60000,left=whole-spent
 const bar=main.querySelector('.solve-bar[data-act="exam-clock"] strong'),box=main.querySelector('.solve')
 if(bar)bar.textContent=clockText(Math.abs(left))
 if(!box)return
 const blocks=clockBlocks(exam),scale=1000/Math.max(whole,spent),by=clockSpent(laps),turn=Math.PI*(1-spent*scale/1000)
 box.classList.toggle('over',left<0)
 box.querySelector('.solve-time strong').textContent=clockText(left<0?-left:Math.ceil(left/1000)*1000)
 box.querySelector('.solve-time small').textContent=!db.timer.start?'Duraklatıldı':left<0?'süreyi aştın':'kaldı'
 let from=0
 box.querySelector('.solve-laps').innerHTML=laps.map(([s,ms])=>{
  const n=ms*scale,path=`<path d="${box.querySelector('.solve-way').getAttribute('d')}" pathLength="1000" stroke="${blocks.find(b=>b.s===s)?.color||'var(--lav)'}" stroke-dasharray="0 ${from.toFixed(2)} ${n.toFixed(2)} 1000"/>`
  from+=n
  return path
 }).join('')
 const planet=box.querySelector('.peaks-planet')
 planet.style.left=(180+162*Math.cos(turn))/3.6+'%';planet.style.top=(196-162*Math.sin(turn))/2.14+'%'
 for(const b of box.querySelectorAll('.solve-parts button'))b.querySelector('b').textContent=clockText(by[b.dataset.act.split(':')[1]]||0)
 if(left<=0&&!clockOver)navigator.vibrate?.([300,150,300])
 clockOver=left<=0
 // The browser drops the lock whenever the page is hidden.
 holdScreen()
}
// The screen stays on while the running clock is in sight.
const awake={lock:null,busy:false,denied:false}
async function holdScreen(){
 const wanted=()=>!!db?.timer.start&&!document.hidden&&!!main.querySelector('.solve')
 if(!wanted()){awake.denied=false;awake.lock?.release().catch(()=>{});awake.lock=null;return}
 if(awake.lock||awake.busy||awake.denied||!navigator.wakeLock)return
 awake.busy=true
 try{const lock=await navigator.wakeLock.request('screen');awake.lock=lock;lock.onrelease=()=>{if(awake.lock===lock)awake.lock=null}}catch{awake.denied=true}
 awake.busy=false
 if(!wanted())holdScreen()
}
function clockTo(s){
 const t=db.timer,exam=clockExam(),on=t.start
 if(!exam||t.s===s||!clockBlocks(exam).some(b=>b.s===s))return
 pause();t.s=s
 if(on)t.start=t.parts.at(-1)[1]
 save();redrawExams('exam-part:'+s)
}
// The study time is saved at once; the result can follow now or later.
function keepExam(run,kept){
 const exam=clockExam(),parts=firstPart(db.timer.parts,kept)
 if(!exam)return
 const {min,...kind}=exam,solved={id:id(),d:capture({...db.timer,parts}).at(-1).d,...kind,spent:clockSpent(clockLaps({...db.timer,parts}))}
 if(!recordTimer(run,19,kept))return
 queueGroupCredit(run,parts,19)
 db.examsSolved=[...(db.examsSolved||[]),solved]
 return solved
}
const examFinish=()=>`<div class="solve-spent"></div><div class="solve-choice"><button type="button" class="primary" data-result="now">Sonuçları gir</button><button type="button" class="soft" data-result="later">Sonra gir</button></div>`
function bindExamFinish(run,kept){
 const blocks=clockBlocks(clockExam())
 for(const b of dlg.querySelectorAll('[data-result]'))b.onclick=()=>{
  const solved=keepExam(run,kept())
  if(!solved)return dlg.close()
  save();render();pwaTimerStateChanged();groupsPresenceChanged()
  if(b.dataset.result==='now')return enterResult(solved.id)
  dlg.close();toast('Süre kaydedildi')
 }
 return ()=>{
  const by=clockSpent(clockLaps({...db.timer,parts:firstPart(db.timer.parts,kept())}))
  $('.solve-spent').innerHTML=blocks.length>1?blocks.filter(b=>by[b.s]).map(b=>`<span><i class="dot" style="background:${b.color}"></i>${esc(b.name)}<b>${duration(by[b.s])}</b></span>`).join(''):''
 }
}
function enterResult(id){
 const solved=(db.examsSolved||[]).find(x=>x.id===id)
 if(!solved)return
 editTest({},data=>{
  db.tests.push({...data,id})
  db.examsSolved=db.examsSolved.filter(x=>x.id!==id)
 },'',{solved})
}
function clockAct(a,k){
 if(a==='exam-solve')startExam()
 else if(a==='exam-part')clockTo(+k)
 else if(a==='exam-result')enterResult(k)
 else if(a==='exam-away'||a==='exam-clock'){
  examView.away=a==='exam-away'
  if(page==='denemeler')render();else location.hash='#calisma/denemeler'
  window.scrollTo(0,0)
 }else if(a==='exam-drop')modal('Denemeyi sil','<p>Sonuç beklemeyecek. Çalışma süren silinmez.</p>',()=>{db.examsSolved=(db.examsSolved||[]).filter(x=>x.id!==k);return 'Deneme silindi'},'','Sil')
 else return false
 return true
}
