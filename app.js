const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),key='odak.v1'
const paths={
info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.25',
calisma:'M12 6Q7 3 2 5v14q5-2 10 1 5-2 10-1V5q-5-2-10 1v14',
planlayici:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5 2 2 4-4',
gruplar:'M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
bugun:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
kaynaklar:'M4 3v18M9 3v18M13 4l5 17M14 7l5-1M2 21h9',
tekrarlar:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
denemeler:'M5 4h3m8 0h3v17H5V4M9 2h6v5H9zM9 12h6m-6 4h4',
istatistik:'M4 20V10m7 10V4m7 16v-7',
settings:'M9 3l1-1h4l1 3 2 1 3-.3 2 3.6-2 2v2l2 2-2 3.6-3-.3-2 1-1 2.4h-4l-1-2.4-2-1-3 .3-2-3.6 2-2v-2l-2-2L4 5.7 7 6l2-1zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
fire:'M12 22C1 22 3 10 7 8c0 3 2 3 2 3C8 6 13 5 12 2c6 3 7 8 6 10l2-2c3 7-3 12-8 12z',
calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h1m3 0h1m3 0h1m-9 3h1m3 0h1',
plus:'M12 5v14M5 12h14',play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',pause:'M6 4h3v16H6zM15 4h3v16h-3z',stop:'M5 5h14v14H5z',close:'M6 6l12 12M6 18L18 6',check:'M5 12l5 5L20 7',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
math:'M4 7h6M7 4v6m7-3h6M5 14l5 5m0-5l-5 5m9-4h6m-6 4h6',
book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
triangle:'M3 20L12 3l9 17zM7 13h10M10 20V13',science:'M8 3h8M10 3v7l-7 10h18l-7-10V3M7 15h10',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',goal:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',more:'M4 12h.3m7.5 0h.3m7.5 0h.3',
trash:'M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13',down:'M6 9l6 6 6-6'}
const ic=k=>`<svg aria-hidden="true" class="ic" viewBox="0 0 24 24" fill="${['play','pause','stop'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k=='more'?3.5:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(a,v,c='soft',label='')=>`<button type="button" data-act="${esc(a)}" class="${c}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${v}</button>`,icon=(a,k,l)=>btn(a,ic(k),'icon',l),plus=(a,l,c='primary')=>btn(a,ic('plus')+l,c)
const pad=n=>String(n).padStart(2,'0'),day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),dayStartMs=6*3600000,now=()=>day(new Date(Date.now()-dayStartMs)),date=d=>new Date(d+'T12:00:00'),add=(d,n)=>{let t=date(d);t.setDate(t.getDate()+n);return day(t)},fmt=(d,op={day:'numeric',month:'long'})=>date(d).toLocaleDateString('tr-TR',op),id=()=>crypto.randomUUID(),legacyReviewDays=[1,7,14,28],zero=()=>({s:19,start:0,parts:[]})
const seed=()=>({v:3,theme:'saturn',goalLog:[],lang:null,name:'Öğrenci',track:'',program:'',university:'',goal:null,examDay:examDate,rank:null,obp:null,timer:zero(),sessions:[],tests:[],topics:[],books:[],tasks:[]})
let db,page,period=0,kind='TYT',lastDay=now(),messageTimer
const toast=t=>{clearTimeout(messageTimer);$('#msg').textContent=t;messageTimer=setTimeout(()=>$('#msg').textContent='',3100)}
const nav={bugun:'Bugün',calisma:'Çalışma',istatistik:'İstatistik',planlayici:'Planlayıcı',gruplar:'Gruplar'}
const studySections={kaynaklar:'Kaynaklar',denemeler:'Denemeler'}
function routePage(hash){
 const path=hash.replace(/^#/,'')
 if(path.startsWith('gruplar/'))return 'gruplar'
 if(path==='tekrarlar'||path==='calisma/tekrarlar')return 'planlayici'
 if(path==='calisma')return studySection
 if(path.startsWith('calisma/')){
  const section=path.slice('calisma/'.length)
  return Object.hasOwn(studySections,section)?section:'kaynaklar'
 }
 return Object.hasOwn(studySections,path)||Object.hasOwn(nav,path)?path:'bugun'
}
const activeNav=p=>Object.hasOwn(studySections,p)?'calisma':p
// Small habits of this device, such as the study tab that was open last.
function habit(key,value){
 try{if(value===undefined)return localStorage.getItem('odak.'+key);localStorage.setItem('odak.'+key,value)}catch{}
}
let studySection=Object.hasOwn(studySections,habit('study')||'')?habit('study'):'kaynaklar'
// The code in an invite link, which also has to survive signing up.
const groupInvite=()=>/^#gruplar\/(.+)/.exec(location.hash)?.[1]
function studyTabs(p){
 return '<nav class="study-sections" aria-label="Çalışma bölümleri">'+Object.entries(studySections).map(([k,l])=>'<a href="#calisma/'+k+'" '+(p===k?'class="selected" aria-current="page"':'')+'>'+ic(k)+l+'</a>').join('')+'</nav>'
}
// Use the curriculum order without changing stored task order or numeric course IDs.
function tasksBySubject(items){
 const order=[...common,geometryId,...new Set(Object.values(advanced).flat()),...langs,19]
 const rank=s=>{const i=order.indexOf(s);return i<0?order.length+Number(s):i}
 return [...items].sort((a,b)=>rank(a.s)-rank(b.s))
}
let planDate='',planMonth=false
// A phone shows the week of the chosen day until the month is opened. Wider screens always show the month.
const planWeek=()=>!planMonth&&matchMedia('(max-width:800px)').matches
function planner(){
 const focus=planDate||now(),month=calendar(1,focus),week=monday(focus),plan=db.tasks.filter(t=>regularTask(t)&&relevant(t.s)),other=db.tasks.filter(t=>regularTask(t)&&!relevant(t.s))
 const byDay=new Map()
 for(const t of plan){if(!byDay.has(t.d))byDay.set(t.d,[]);byDay.get(t.d).push(t)}
 const current=tasksBySubject(byDay.get(focus)||[]),overdue=tasksBySubject(plan.filter(t=>!t.done&&t.d<now()&&t.d!==focus).sort((a,b)=>a.d.localeCompare(b.d)))
 const daysHead=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(d=>'<span class="planner-weekday">'+d+'</span>').join('')
 const first=monday(month.from),last=add(monday(month.end),6),days=[]
 for(let d=first;d<=last;d=add(d,1))days.push(d)
 const cells=days.map(d=>{
  const items=byDay.get(d)||[],pending=items.filter(t=>!t.done).length
  return `<button type="button" class="planner-day ${d===now()?'today':''} ${d===focus?'selected':''} ${monday(d)===week?'in-week':''} ${d<month.from||d>month.end?'outside':''}" data-act="plan-day:${d}" aria-pressed="${d===focus}" aria-label="${esc(fmt(d,{day:'numeric',month:'long',year:'numeric'})+' · '+items.length+' görev, '+pending+' bekleyen')}"><span>${date(d).getDate()}</span>${items.length?'<span class="planner-count '+(pending?'':'complete')+'">'+items.length+'</span>':''}</button>`
 }).join('')
 const routines=tasksBySubject(routineDays(focus))
 const dayReviews=tasksBySubject(reviews().filter(t=>t.d===focus||focus===now()&&!t.done&&t.d<focus))
 const movable=current.some(t=>!t.done)&&!habit('drag')
 return heading('Planlayıcı','','<div class="planner-add">'+plus('plan-routine','Rutin ekle','soft')+plus('plan-review','Tekrar ekle','soft')+plus('plan-task','Görev ekle')+'</div>')+
  '<div class="grid planner-grid"><section class="card planner-calendar">'+
  '<div class="calendar-nav"><button type="button" class="soft" data-act="plan-shift:-1" aria-label="Önceki '+(planWeek()?'hafta':'ay')+'">‹</button><b>'+esc(month.label)+'</b><button type="button" class="plan-title" data-act="plan-month" aria-expanded="'+planMonth+'">'+esc(month.label)+ic('down')+'</button><button type="button" class="soft" data-act="plan-shift:1" aria-label="Sonraki '+(planWeek()?'hafta':'ay')+'">›</button></div>'+
  '<div class="planner-days '+(planMonth?'':'one-week')+'">'+daysHead+cells+'</div>'+
  (movable||focus!==now()?'<div class="row planner-foot"><small>'+(movable?'Görevi basılı tutup başka bir güne sürükleyebilirsin.':'')+'</small>'+(focus===now()?'':btn('plan-day:'+now(),'Bugüne dön','text'))+'</div>':'')+'</section>'+
  '<div class="stack">'+(routines.length||db.tasks.some(t=>t.routine)?'<section class="card routine-card">'+title('Rutinler',btn('manage-routines','Düzenle','text'))+
  (routines.map(task).join('')||empty('Bu gün için rutin yok.'))+'</section>':'')+'<section class="card">'+title(fmt(focus,{weekday:'long',day:'numeric',month:'long'}),plus('plan-task','Ekle','text'),current.length?current.filter(t=>t.done).length+' / '+current.length:'')+
  (current.map(task).join('')||empty('Bu gün için görev yok.'))+'</section>'+
  (dayReviews.length?'<section class="card">'+title('Tekrarlar',plus('plan-review','Ekle','text'),dayReviews.filter(t=>t.done).length+' / '+dayReviews.length)+dayReviews.map(review).join('')+'</section>':'')+
  (overdue.length?'<section class="card">'+title('Geciken görevler','',overdue.length)+overdue.map(task).join('')+'</section>':'')+
  otherWork('görevler',tasksBySubject(other),task)+otherWork('tekrarlar',reviews(false),review)+'</div></div>'+
  '<div class="planner-trash" hidden aria-label="Görevi sil">'+ic('trash')+'<span>Sil</span></div>'
}
function groupsPage(){return typeof renderGroupsPage==='function'?renderGroupsPage():'<div class="heading"><h1>Gruplar</h1></div>'}
const options=(list,s)=>list.map((x,i)=>`<option value="${i}" ${i===s?'selected':''}>${esc(x)}</option>`).join('')
const duration=ms=>{let n=Math.floor(ms/60000);return n>=60?Math.floor(n/60)+' sa'+(n%60?' '+n%60+' dk':''):ms>0&&n===0?Math.max(1,Math.floor(ms/1000))+' sn':n+' dk'}
const digital=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(pad).join(':')
function active(t=db.timer){return t.parts.length||t.start}
const localClock=d=>((d.getHours()*60+d.getMinutes())*60+d.getSeconds())*1000+d.getMilliseconds()
function capture(t=db.timer){
 const out=new Map()
 const ranges=[...t.parts.map(part=>[part[0],part[1],part[2]??t.s]),...(t.start?[[t.start,Date.now(),t.s]]:[])]
 for(let [a,b,s] of ranges){
  while(a<b){
   // A study day runs from 06.00 to 05.59. Spans keep the clock, so midnight splits them too.
   const dt=new Date(a),d=day(new Date(a-dayStartMs)),start=localClock(dt)
   dt.setHours(start<dayStartMs?6:24,0,0,0)
   const e=Math.min(b,+dt)
   if(e<=a)break
   if(!out.has(d))out.set(d,{d,ms:0,spans:[],subjects:new Map()})
   const row=out.get(d),end=localClock(new Date(e))||86400000,last=row.spans.at(-1)
   // Changing the subject of an exam does not interrupt it.
   if(last?.[1]===start)last[1]=end;else row.spans.push([start,end])
   row.ms+=e-a
   row.subjects.set(s,(row.subjects.get(s)||0)+(e-a))
   a=e
  }
 }
 const exam=clockExam(t)
 return [...out.values()].map(row=>({d:row.d,ms:row.ms,spans:row.spans,subjects:(exam?blockSubjects(exam,row.subjects):[...row.subjects]).map(([s,ms])=>({s,ms}))}))
}
function split(t=db.timer){return Object.fromEntries(capture(t).map(r=>[r.d,r.ms]))}
const sum=a=>a.reduce((s,x)=>s+x,0),total=d=>sum(db.sessions.filter(r=>r.d===d).map(r=>r.ms))+(split()[d]||0)
// Existing four-check records retain their original calendar dates. New
// schedules store explicit dates; completion follows dates, not shifted indexes.
function reviewDates(t){return t.reviewDates||(t.checks?legacyReviewDays.map(n=>add(t.d,n)):[])}
function reviewMap(t){return new Map(reviewDates(t).map((d,i)=>[d,!!t.checks?.[i]]))}
function reviewRecord(values){
 const dates=[...values.keys()].sort()
 return {reviewDates:dates,checks:dates.map(d=>!!values.get(d))}
}
function reviews(visible=true){return db.topics.filter(t=>relevant(t.s)===visible).flatMap(t=>reviewDates(t).map((d,i)=>({...t,d,i,done:!!t.checks[i]}))).sort((a,b)=>a.d.localeCompare(b.d))}
function heading(h,sub,actions=''){return `<div class="row heading"><div><h1>${esc(h)}</h1>${sub?'<div class="sub">'+esc(sub)+'</div>':''}</div>${actions}</div>`}
const title=(h,r='',count='')=>`<div class="row title"><div class="left"><h2>${h}</h2>${count!==''?'<span class="pill">'+count+'</span>':''}</div>${r}</div>`
const empty=t=>'<div class="empty">'+esc(t)+'</div>'
function taskTitle(t){return subjects[t.s]}
function taskDescription(t){
 if(typeof t.description==='string')return t.description
 const book=oneBook(t.bookId)
 return t.name===t.src||t.name===book?.name?'':t.name||''
}
function taskPickText(pick,book,t){
 const line=book?.outline?.find(x=>x.id===pick.lineId)
 const label=line?lineName(line):pick.label||(pick.lineId===t.lineId?t.lineLabel:'')
 if((line?.single??pick.single)&&label)return label
 const unit=book?.unit||pick.unit||'test'
 return [line?.flat?'':label,unit[0].toLocaleUpperCase('tr')+unit.slice(1)+' '+selectedRanges(pick.marks||[])].filter(Boolean).join(' · ')
}
function taskDetail(t,includeDescription=true){
 const book=oneBook(t.bookId),source=book?.name||t.src
 const lines=t.picks?.length?t.picks.map(p=>taskPickText(p,book,t)):[t.lineLabel]
 const desc=includeDescription&&taskDescription(t)
 return [source,...lines,desc&&!lines.includes(desc)&&desc].filter(Boolean).join(' · ')
}
function taskTime(min){
 if(!min)return ''
 const h=Math.floor(min/60),m=min%60
 return [h?h+' saat':'',m?m+' dk':''].filter(Boolean).join(' ')
}
function taskCircle(action,t,label){
 return `<button type="button" class="task-circle ${t.done?'on':''}" data-act="${esc(action)}" aria-pressed="${!!t.done}" aria-label="${esc((t.done?'Geri al · ':'Tamamla · ')+label)}">${t.done?ic('check'):''}</button>`
}
function taskPill(t,fields,open,toggle,movable=false){
 const heading=taskTitle(t)
 return `<div class="item row task task-pill ${t.done?'done':''}" data-task="${esc(t.id)}" ${movable?'draggable="true"':''}>
  ${taskCircle(toggle,t,heading)}
  <button type="button" class="task-open" data-act="${esc(open)}">
   <span class="grow"><b class="task-subject">${esc(heading)}</b>${fields.filter(Boolean).map(field=>'<span class="task-part"><i> · </i>'+esc(field)+'</span>').join('')}</span>
  </button>
  ${movable?btn('open-task:'+t.id,ic('edit'),'icon task-edit','Görev içeriği · '+heading):''}
 </div>`
}
// The date shows only on a row that belongs to another day than the screen.
const otherDay=d=>d===(page==='planlayici'?planDate||now():now())?'':fmt(d)
function task(t){
 const detail=taskDetail(t,false),desc=taskDescription(t)
 const {count,total}=taskProgress(t)
 const routine=routineTemplate(t)
 const fields=[detail,desc!==detail?desc:'',taskTime(t.min),total&&count&&!t.done?taskRemaining(t,oneBook(t.bookId),count,total):'',routine?routineLabel(routine):repeatLabel(t.repeat),
  t.routineId?'':otherDay(t.d)]
 return taskPill(t,fields,'open-task:'+t.id,'task-toggle:'+t.id,page==='planlayici'&&!t.done&&regularTask(t))
}
function otherWork(label,items,draw){
 if(!items.length)return ''
 return `<details class="card outside"><summary>Diğer derslerdeki ${label} (${items.length})</summary><small>Dersini düzenleyerek bu kayıtları planına taşıyabilirsin.</small>${items.map(draw).join('')}</details>`
}
function review(r){
 return taskPill(r,['Tekrar',r.name,sourceLabel(r),otherDay(r.d)],'topic:'+r.id,'mark:'+r.id+':'+r.d)
}
function home(){
 const d=now(),t=db.timer,exam=clockExam(),plan=db.tasks.filter(t=>regularTask(t)&&relevant(t.s)),other=db.tasks.filter(t=>regularTask(t)&&!relevant(t.s)&&(!t.done||t.d>=d)),ts=[...routineDays(d),...plan.filter(t=>t.d===d)],due=reviews().filter(t=>t.d===d),items=tasksBySubject([...ts,...due]),left=Math.round((date(examDate)-date(d))/86400000)
 return heading('Merhaba, '+db.name,fmt(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),`<div class="left"><button class="tag fire streak-info" type="button" data-act="streak" aria-describedby="streakHelp" title="Seri nasıl işler?">${ic('fire')}<span id="streak">0 gün seri</span>${ic('info')}<span id="streakHelp" hidden>Seri nasıl işler?</span></button><div class="divider"></div><span class="tag" title="TYT · 19 Haziran 2027 | AYT ve YDT · 20 Haziran 2027">${ic('calendar')}${left>0?'YKS’ye '+left+' gün':left===0?'YKS bugün':'YKS · '+fmt(examDate)}</span></div>`)+
 `<section class="hero"><div id="skyArt" aria-hidden="true"></div><div class="watch-label">${ic('clock')}${exam?esc(examLabel(clockShape(exam)))+(t.start?'':' · Duraklatıldı'):t.start?'Çalışma sürüyor':active()?'Duraklatıldı':'Kronometre'}</div><div class="digits" id="timer">00:00:00</div><div class="pair">${exam?btn('exam-clock','Denemeye dön','primary'):btn('start',t.start?ic('pause')+'Duraklat':ic('play')+(active()?'Devam et':'Başlat'),'primary')}${active()?btn('finish',ic('stop')+'Bitir','soft'):plus('manual','Süre ekle','soft')}</div></section>
 <div class="grid home-grid"><div class="stack"><section class="card daily-plan">${title('Bugünün planı',plus('task','Görev ekle','text'),items.length?items.filter(t=>t.done).length+' / '+items.length:'')}${items.map(t=>due.includes(t)?review(t):task(t)).join('')||empty('Bugün için planın yok.')}</section>
 ${otherWork('görevler',tasksBySubject(other.filter(t=>t.d===d)),task)}</div>
 <div class="stack"><section class="card">${title(db.goal?'Günlük hedef':'Bugünkü çalışman',db.goal?icon('goals','edit','Günlük hedefi düzenle'):'')}
 ${db.goal?`<div class="target"><div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke="#323140" stroke-width="10" fill="none"/><g id="arcs"></g></svg><b id="pct"></b></div><div><div class="sub">Çalışılan süre</div><div id="studied" class="amount"></div><div class="sub" style="margin-top:12px">Hedef</div><div class="amount">${duration(db.goal*60000)}</div></div></div>
 <div id="ring-list"></div><div class="foot row"><span class="left">${ic('clock')}Kalan süre</span><b id="remain"></b></div>`:`<div class="daily-empty"><span class="tile">${ic('clock')}</span><div class="grow"><span id="studied" class="amount"></span><small>Çalışılan süre</small></div>${btn('goals','Süre hedefi belirle','text')}</div>`}</section></div></div>`
}
const net=([a,b])=>a-b/4,score=t=>sum((t.own?.rows||t.rows).map(net)),tr=n=>n.toLocaleString('tr-TR'),tabs=(a,list,v)=>'<div class="left tabs">'+list.map((name,i)=>btn(a+':'+i,name,i===v?'chosen':'')).join('')+'</div>'
function render(){if(!db)return
 const previous=page;page=routePage(location.hash)
 if(Object.hasOwn(studySections,page)&&page!==studySection)habit('study',studySection=page)
 document.body.dataset.page=page
 applyTheme(db.theme)
 const top=activeNav(page)
 $('#primary-nav').innerHTML=Object.entries(nav).map(([k,l])=>`<a href="#${k==='calisma'?k+'/'+studySection:k}" ${k===top?'class="active" aria-current="page"':''}>${ic(k)}<span>${l}</span></a>`).join('')
 $('#prefs').innerHTML='<button id="cloud" data-act="cloud">'+syncStatus()+'</button>'+icon('settings','settings','Ayarlar')+btn('account',esc(db.name[0].toLocaleUpperCase('tr')),'avatar','Hesabım')
 const filters=page==='kaynaklar'&&previous===page&&$('#bookQuery')?['bookQuery','bookSubject','bookState'].map(id=>$('#'+id).value):null
 const opened=openedParts=page==='kaynaklar'&&previous===page?openParts():new Map(),logOpen=previous===page&&main.querySelector('.more-sessions')?.open
 main.innerHTML=(top==='calisma'?studyTabs(page):'')+({bugun:home,kaynaklar:resources,denemeler:tests,istatistik:stats,planlayici:planner,gruplar:groupsPage})[page]();if(page==='kaynaklar'){restoreParts(opened);bindLibrary(filters)}else pulse=null; state(syncStatus());tick()
 if(logOpen){const log=main.querySelector('.more-sessions');if(log)log.open=true}
 if(page==='denemeler')bindExams()
 holdScreen()
 if(page==='planlayici')bindPlannerDrag()
 if(page==='gruplar'&&typeof bindGroupForms==='function')bindGroupForms()
 if(page==='gruplar'&&previous!==page&&typeof enterGroups==='function')enterGroups()
 if(typeof syncGroupRoom==='function')syncGroupRoom()
}
const field=(l,k,v='',t='text',extra='required')=>`<label>${l}<input name="${k}" type="${t}" value="${esc(v)}" maxlength="100" ${extra}></label>`,subject=(v=db.timer.s)=>`<label>Ders<select name="s">${courseOptions(v)}</select></label>`
function modal(h,html,submit,remove='',label='Kaydet'){
 dlg.innerHTML=title(h,icon('close','close','Kapat'))+`<form>${html}<p id="error" class="red" role="alert" hidden></p><div class="row">${remove?btn('del:'+remove,'Sil','red'):''}<button class="primary">${label}</button></div></form>`
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));for(let k in f)if(typeof f[k]==='string')f[k]=f[k].trim()
 if(('name'in f&&!f.name)||('unit'in f&&!f.unit))return error('Alanları boş bırakma.')
 const result=submit(f);if(result===false)return
 dlg.close();save();render();toast(result||'Kaydedildi')}
}
function error(t){$('#error').hidden=false;$('#error').textContent=t;return false}
const lists={task:'tasks',book:'books',topic:'topics',test:'tests',session:'sessions'}
function edit(a,k,preset={}){
 const arr=db[lists[a]],obj=arr?.find(x=>x.id===k),o=obj||preset,remove=k?a+':'+k:'',put=data=>{if(obj)Object.assign(obj,data);else arr.push({id:id(),...data})}
 if(a==='task'||a==='topic')return editTask(o,put,remove,a==='topic')
 if(a==='book')return editBook(o,put,remove,null,preset.addLine)
 if(a==='manual')return manual()
 if(a==='settings')return openGoals(true)
 if(a==='test')return editTest(o,put,remove)
}
function valid(b){
 const str=s=>typeof s==='string'&&s.length<500,ok=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&day(date(d))===d
 const pos=n=>Number.isSafeInteger(n)&&n>=0,sub=o=>pos(o.s)&&o.s<subjects.length
 const rank=n=>pos(n)&&n>=1&&n<=9999999,goal=n=>pos(n)&&n>=1&&n<=1440
 if(![1,2,3].includes(b.v)||!str(b.name)||!b.name.trim()||!ok(b.examDay)||!sub(b.timer)||!Array.isArray(b.timer.parts)||active(b.timer))return false
 if(b.v>=2&&(!str(b.program)||!str(b.university)||!str(b.track)||(b.track!==''&&!Object.hasOwn(tracks,b.track))))return false
 if(!(b.v>=2&&b.rank===null)&&!rank(b.rank)||!(b.v>=2&&b.goal===null)&&!goal(b.goal))return false
 if(b.archive&&(b.v<2||!Array.isArray(b.archive.books)||!Array.isArray(b.archive.tasks)||
  b.archive.rank!==undefined&&!rank(b.archive.rank)||b.archive.goal!==undefined&&!goal(b.archive.goal)))return false
 if(b.examGoals!=null&&!examGoalsValid(b.examGoals)||b.examKits!=null&&!examKitsValid(b.examKits)||b.examsSolved!=null&&!(examsSolvedValid(b.examsSolved)&&b.examsSolved.every(x=>ok(x.d))))return false
 if(b.obp!=null&&!(Number.isFinite(b.obp)&&b.obp>=250&&b.obp<=500)||b.placed!=null&&typeof b.placed!=='boolean')return false
 if(b.goalLog!==undefined&&(!Array.isArray(b.goalLog)||!b.goalLog.every(g=>ok(g.d)&&(g.goal===null||goal(g.goal)))))return false
 if(b.lang!=null&&!langs.includes(b.lang))return false
 if(!pos(b.timer.s)||!pos(b.timer.start))return false
 for(const list of Object.values(lists)){
  if(!Array.isArray(b[list]))return false
  const rows=['books','tasks'].includes(list)&&b.archive?b[list].concat(b.archive[list]):b[list]
  for(const o of rows){
   if((o.lineId!=null&&!str(o.lineId))||(o.lineLabel!=null&&!str(o.lineLabel)))return false
   if((o.bookId!=null&&!str(o.bookId))||(o.src!=null&&!str(o.src)))return false
   if(!str(o.id)||!/^[\da-f-]{36}$/.test(o.id)||(list!=='tests'&&!sub(o))||(list!=='books'&&!ok(o.d))||(list!=='sessions'&&!str(o.name)))return false
   if(list==='books'&&!outlineValid(o))return false
   if(list==='books'&&(!pos(o.n)||!pos(o.total)||o.n>o.total||!str(o.unit)||!o.unit))return false
   if(list==='tasks'&&(!pos(o.min)||!str(o.src)||o.description!=null&&!str(o.description)))return false
   if(list==='tasks'&&(o.routine!=null&&typeof o.routine!=='boolean'||o.routineId!=null&&(!str(o.routineId)||!/^[\da-f-]{36}$/.test(o.routineId))||o.routine&&(o.routineId||o.done||!repeatKinds[o.repeat])))return false
   if(list==='tasks'&&o.routine){
    if(o.days!=null&&(!Array.isArray(o.days)||!o.days.length||o.days.length>7||!o.days.every((v,i)=>pos(v)&&v<7&&(!i||v>o.days[i-1]))))return false
    if(o.until!=null&&!ok(o.until))return false
   }
   if(list==='tasks'&&o.repeat!=null&&o.repeat!==''&&!['day','week','biweek','month'].includes(o.repeat))return false
   if(list==='tasks'&&o.picks!=null&&(!Array.isArray(o.picks)||!o.picks.every(pick=>pick&&str(pick.lineId)&&Array.isArray(pick.marks)&&pick.marks.every(n=>pos(n)&&n>0)&&(pick.checked==null||Array.isArray(pick.checked)&&pick.checked.every(n=>pick.marks.includes(n))))))return false
   if(list==='sessions'&&o.subjects!=null&&(!Array.isArray(o.subjects)||!o.subjects.length||!o.subjects.every(x=>x&&sub(x)&&pos(x.ms))||sum(o.subjects.map(x=>x.ms))!==o.ms))return false
   if(list==='sessions'&&o.sources!=null&&(!Array.isArray(o.sources)||!o.sources.length||!o.sources.every(x=>x&&str(x.bookId)&&str(x.src)&&sub(x)&&pos(x.ms)&&Array.isArray(x.worked)&&x.worked.every(w=>typeof w==='string'))||sum(o.sources.map(x=>x.ms))!==o.ms))return false
   if(list==='sessions'&&o.exam!=null&&!str(o.exam))return false
   if(list==='sessions'&&o.worked!=null&&(!Array.isArray(o.worked)||!o.worked.every(x=>typeof x==='string')))return false
   if(list==='sessions'&&(!pos(o.ms)||o.spans!=null&&(!Array.isArray(o.spans)||!o.spans.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>pos(x)&&x<=86400000)))))return false
   if(list==='topics'){
    if(!Array.isArray(o.checks)||!o.checks.every(v=>typeof v==='boolean'))return false
    if(o.reviewDates===undefined){if(o.checks.length!==legacyReviewDays.length)return false}
    else if(!Array.isArray(o.reviewDates)||!o.reviewDates.length||o.reviewDates.length!==o.checks.length||!o.reviewDates.every((d,i)=>ok(d)&&(!i||d>o.reviewDates[i-1])))return false
   }
   if(list==='tests'&&(!str(o.type)||!Object.hasOwn(exams,o.type)||!str(o.weak)||!Array.isArray(o.rows)||
     o.rows.length!==schema({...o,own:null}).length||!o.rows.every((row,i)=>Array.isArray(row)&&row.length===2&&row.every(pos)&&sum(row)<=schema({...o,own:null})[i][1])||!examValid(o)))return false
  }
 }
 return true
}
function pause(){const t=db.timer;if(t.start){t.parts.push([t.start,Math.max(t.start,Date.now()),t.s]);t.start=0}}
function moveTaskTo(id,d,persist=true){
 const task=db.tasks.find(x=>x.id===id)
 if(!task||task.done||!regularTask(task)||!/^\d{4}-\d\d-\d\d$/.test(d)||d<'2020-01-01'||d>'2099-12-31'||day(date(d))!==d||task.d===d)return false
 task.d=d
 task.monthDay=0
 planDate=d
 if(persist){save();render()}
 return true
}
function removePlannerTask(id){
 const task=db.tasks.find(x=>x.id===id)
 if(!task||task.done||!regularTask(task))return false
 db.tasks=db.tasks.filter(x=>x.id!==id)
 save();render();toast('Görev silindi')
 return true
}
function bindPlannerDrag(){
 let activeRow,target,trashHot=false,holdTimer
 const trashEl=()=>main.querySelector('.planner-trash')
 const dayAt=(x,y)=>document.elementFromPoint(x,y)?.closest('.planner-calendar .planner-day')
 const trashAt=(x,y)=>document.elementFromPoint(x,y)?.closest('.planner-trash')
 function showTrash(on){
  const el=trashEl()
  if(!el)return
  el.hidden=!on
  if(!on)el.classList.remove('hot')
 }
 function highlight(day){
  if(day===target)return
  target?.classList.remove('drop')
  target=day
  target?.classList.add('drop')
 }
 function markTrash(on){
  trashHot=!!on
  trashEl()?.classList.toggle('hot',trashHot)
 }
 function startDrag(row){
  activeRow=row
  row.classList.add('dragging')
  showTrash(true)
 }
 function trackPoint(x,y){
  const over=trashAt(x,y)
  markTrash(!!over)
  highlight(over?null:dayAt(x,y))
  const top=main.getBoundingClientRect().top
  if(y<top+45)main.scrollTop-=18
 }
 function finish(commit){
  const row=activeRow,d=target?.dataset.act.split(':')[1],remove=trashHot
  highlight(null)
  markTrash(false)
  showTrash(false)
  row?.classList.remove('dragging')
  activeRow=null
  clearTimeout(holdTimer)
  holdTimer=null
  if(!commit||!row)return
  if(remove||d)habit('drag','1')
  if(remove)return removePlannerTask(row.dataset.task)
  if(d&&moveTaskTo(row.dataset.task,d))toast('Görev taşındı')
 }
 for(const row of main.querySelectorAll('.task[draggable=true]')){
  const lockDrag=control=>{
   if(!control)return
   control.addEventListener('pointerdown',()=>{row.draggable=false})
   control.addEventListener('pointerup',()=>{row.draggable=true})
   control.addEventListener('pointercancel',()=>{row.draggable=true})
  }
  lockDrag(row.querySelector('.task-edit'))
  lockDrag(row.querySelector('.task-circle'))
  row.ondragstart=e=>{
   if(e.target.closest('.task-edit,.task-circle')){e.preventDefault();return}
   startDrag(row)
   e.dataTransfer.setData('text/plain',row.dataset.task)
   e.dataTransfer.effectAllowed='move'
  }
  row.ondragend=()=>finish(false)
  // Touch: hold the row to drag. A short tap still opens the task; vertical move scrolls.
  row.onpointerdown=e=>{
   if(e.pointerType==='mouse'||!e.isPrimary)return
   if(e.target.closest('button'))return
   const x=e.clientX,y=e.clientY
   holdTimer=setTimeout(()=>{
    holdTimer=null
    startDrag(row)
    row.setPointerCapture(e.pointerId)
   },280)
   row.onpointermove=p=>{
    if(holdTimer&&Math.hypot(p.clientX-x,p.clientY-y)>8){
     clearTimeout(holdTimer)
     holdTimer=null
     row.onpointermove=null
     return
    }
    if(!activeRow)return
    p.preventDefault()
    trackPoint(p.clientX,p.clientY)
   }
   const stop=(commit,p)=>{
    row.onpointermove=null
    row.onpointerup=null
    row.onpointercancel=null
    row.onlostpointercapture=null
    if(holdTimer){clearTimeout(holdTimer);holdTimer=null}
    if(!activeRow)return
    if(commit&&p)trackPoint(p.clientX,p.clientY)
    finish(commit)
   }
   row.onpointerup=p=>stop(true,p)
   row.onpointercancel=row.onlostpointercapture=()=>stop(false)
  }
 }
 for(const cell of main.querySelectorAll('.planner-calendar .planner-day')){
  cell.ondragover=e=>{if(activeRow){e.preventDefault();markTrash(false);highlight(cell)}}
  cell.ondragleave=e=>{if(!cell.contains(e.relatedTarget))highlight(null)}
  cell.ondrop=e=>{if(activeRow){e.preventDefault();markTrash(false);highlight(cell);finish(true)}}
 }
 const bin=trashEl()
 if(bin){
  bin.ondragover=e=>{if(activeRow){e.preventDefault();highlight(null);markTrash(true)}}
  bin.ondragleave=e=>{if(!bin.contains(e.relatedTarget))markTrash(false)}
  bin.ondrop=e=>{if(activeRow){e.preventDefault();markTrash(true);finish(true)}}
 }
}
function act(a,k,j,index){
 const t=db.timer
 if(a==='streak')return showStreak()
 if(a.startsWith('groups-')&&typeof groupsAct==='function')return groupsAct(a,k,j)
 if(a==='task-test')return toggleTaskTest(k,+j,+index)
 if(a==='cloud')return cloud();if(a==='account')return account();if(a==='close')return dlg.close()
 if(a==='pwa-guide')return openInstallGuide()
 if(a==='plan-day'){planDate=k;render();return}
 if(a==='plan-shift'){planDate=planWeek()?add(planDate||now(),7*k):periodStart(1,planDate||now(),+k);render();return}
 if(a==='plan-month'){planMonth=!planMonth;render();return}
 if(a==='plan-task')return edit('task',null,{d:planDate||now()})
 if(a==='plan-routine')return edit('task',null,{d:planDate||now(),routine:true,repeat:'day'})
 if(a==='plan-review')return edit('topic',null,{d:planDate||now()})
 if(a==='manage-routines')return manageRoutines()
 if(a==='day'){selectedDay=k==='clear'||k===selectedDay?'':k;render();if(selectedDay)$('#detail')?.scrollIntoView({block:'nearest'});return}
 if(a==='goals')return openDailyGoal()
 if(a==='open-task')return openTask(k)
 if(a==='complete-task')return completeTask(k)
 if(a==='task-toggle')return toggleTaskCompletion(k)
 if(a==='move-task')return moveTask(k)
 if(['task','topic','book','manual','settings','test'].includes(a))return edit(a,k)
 if(a==='del'&&k==='task'&&db.tasks.some(t=>t.id===j&&t.routine))return modal('Rutini sil','<p>Rutin bundan sonra tekrarlanmayacak. Tamamlanan ve kısmen yapılan günler korunur.</p>',()=>{db.tasks=db.tasks.filter(t=>t.id!==j);return 'Rutin silindi'},'','Sil')
 if(a==='del')return modal('Kaydı sil','<p>Bu '+({topic:'konu ve tüm tekrarları',task:'görev',session:'oturum',book:'kaynak',test:'deneme'})[k]+' silinecek. Bu işlemi geri alamazsın.</p>',()=>{if(k==='session'&&typeof removeGroupCredit==='function')removeGroupCredit(db.sessions.find(x=>x.id===j));db[lists[k]]=db[lists[k]].filter(x=>x.id!==j);return 'Silindi'},'','Sil')
 if(a==='start'){
  if(t.start)pause();else{if(!active())t.s=19;t.start=Date.now()}
  const toGroup=t.start&&typeof openGroupForSession==='function'&&openGroupForSession()
  if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()
  if(typeof groupsPresenceChanged==='function')groupsPresenceChanged()
  if(toGroup){
   save()
   return glide(()=>{
    render();toTop()
    if(!habit('sessionRoomHint')){
     toast('Süren başladı. Grubundan Bugün’e dönebilirsin.')
     habit('sessionRoomHint','1')
    }
   },true)
  }
 }
 if(a==='finish')return finishTimer()
 if(a==='toggle'){
 const x=db.tasks.find(x=>x.id===k)
 if(!x)return
 if(taskProgress(x).total)return openTask(k)
 if(dlg.open)dlg.close()
 const toggle=()=>{
  x.done=!x.done
  if(!x.done){
   db.topics=db.topics.filter(y=>y.link!==k)
   dropRepeat(x)
   return 'Görev geri alındı'
  }
  spawnRepeat(x)
  return 'Görev tamamlandı'
 }
 if(x.done&&db.topics.some(y=>y.link===k&&y.checks.some(Boolean)))return modal('Görevi geri al','<p>Bu görevle birlikte oluşturulan tekrarlar ve işaretlerin de silinecek.</p>',toggle,'','Geri al')
 const completed=!x.done
 toast(toggle())
 if(completed&&x.review&&!db.topics.some(y=>y.link===k)){
  // Finish the task even if the student closes the optional review editor.
  save();render()
  return planReview({s:x.s,bookId:x.bookId,src:x.src,lineId:x.lineId,lineLabel:x.lineLabel,name:x.name,d:now()},data=>{
   if(x.done&&!db.topics.some(y=>y.link===k))db.topics.push({id:id(),link:k,...data})
   return 'Tekrar planı kaydedildi'
  })
 }
 }
 if(a==='mark'){
  const x=db.topics.find(x=>x.id===k),i=x?reviewDates(x).indexOf(j):-1
  if(i<0)return
  x.checks[i]=!x.checks[i];toast(x.checks[i]?'Tekrar tamamlandı':'Tekrar geri alındı')
 }
 if(a.startsWith('exam-'))return examAct(a,k,j)
 if(['testPage','testMark','addLine','addTopic','lineTask'].includes(a))return resourceAction(a,k,j,index)
 if(a==='period'){selectedDay='';anchor='';period=+k;render();return}
 if(a==='shift'){selectedDay='';anchor=k==='reset'?'':periodStart(period,anchor||now(),+k);render();return}
 save();render();if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)act(...b.dataset.act.split(':'))})
window.addEventListener('hashchange',()=>{dlg.close();render();main.scrollTop=0;window.scrollTo(0,0)})
