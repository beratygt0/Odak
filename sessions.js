'use strict'
const repeatKinds={day:'Her gün',week:'Her hafta',biweek:'Her 2 hafta',month:'Her ay'}
function repeatLabel(kind){return repeatKinds[kind]||''}
function nextRepeatDate(d,kind,anchor){
 if(kind==='day')return add(d,1)
 if(kind==='week')return add(d,7)
 if(kind==='biweek')return add(d,14)
 if(kind!=='month')return ''
 const t=date(d),dayNum=anchor||t.getDate()
 t.setDate(1);t.setMonth(t.getMonth()+1)
 const last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate()
 t.setDate(Math.min(dayNum,last))
 return day(t)
}
function regularTask(t){return !t.routine&&!t.routineId}
function routineLabel(r){
 const label=r.repeat==='week'&&r.days?.length?r.days.map(i=>dayNames[i]).join(', '):repeatLabel(r.repeat)
 return label+(r.until?' · '+fmt(r.until)+' son gün':'')
}
function routineDue(r,d){
 if(d<r.d||d>'2099-12-31'||r.until&&d>r.until)return false
 if(r.repeat==='week'&&r.days?.length)return r.days.includes((date(d).getDay()+6)%7)
 const days=(Date.parse(d)-Date.parse(r.d))/86400000
 if(r.repeat==='day')return true
 if(r.repeat==='week'||r.repeat==='biweek')return days%(r.repeat==='week'?7:14)===0
 if(r.repeat==='month'){
  const target=date(d),last=new Date(target.getFullYear(),target.getMonth()+1,0).getDate()
  return target.getDate()===Math.min(r.monthDay||date(r.d).getDate(),last)
 }
 return false
}
function routineOccurrenceId(r,d){return r.id.slice(0,24)+d.replaceAll('-','')+'0000'}
function emptyRoutineDay(t){
 const row=JSON.parse(JSON.stringify(t))
 row.done=false;row.review=false;row.sourceApplied=true
 for(const pick of row.picks||[])delete pick.checked
 return row
}
function routineDay(r,d){
 const row=emptyRoutineDay(r)
 delete row.routine;delete row.days;delete row.until
 return {...row,id:routineOccurrenceId(r,d),d,routineId:r.id,repeat:'',monthDay:0}
}
function routineTemplate(t){return t.routineId?db.tasks.find(r=>r.routine&&r.id===t.routineId):undefined}
function routineDays(d){
 const templates=new Set(db.tasks.filter(t=>t.routine&&routineDue(t,d)).map(t=>t.id))
 const stored=db.tasks.filter(t=>t.routineId&&t.d===d&&(templates.has(t.routineId)||t.done||taskProgress(t).count))
 const existing=new Set(stored.map(t=>t.routineId))
 return [...stored,...db.tasks.filter(r=>r.routine&&!existing.has(r.id)&&routineDue(r,d)).map(r=>routineDay(r,d))]
}
function taskById(key,store=false){
 if(typeof key!=='string')return
 const saved=db.tasks.find(t=>!t.routine&&t.id===key)
 if(saved)return saved
 const suffix=key.slice(24)
 if(!/^\d{8}0000$/.test(suffix))return
 const d=suffix.slice(0,4)+'-'+suffix.slice(4,6)+'-'+suffix.slice(6,8)
 if(day(date(d))!==d)return
 const r=db.tasks.find(t=>t.routine&&routineOccurrenceId(t,d)===key&&routineDue(t,d))
 if(!r)return
 const row=routineDay(r,d)
 if(store)db.tasks.push(row)
 return row
}
// Keep old occurrence IDs and their progress. One template per legacy chain.
function migrateTaskRoutines(data){
 const tasks=data.tasks,byId=new Map(tasks.map(t=>[t.id,t])),chains=new Map()
 for(const t of tasks){
  if(!regularTask(t)||!repeatKinds[t.repeat])continue
  let root=t.id,cursor=t
  const seen=new Set([root])
  while(cursor?.prevId&&!seen.has(cursor.prevId)){
   root=cursor.prevId;seen.add(root);cursor=byId.get(root)
  }
  const group=chains.get(root)||[]
  group.push(t);chains.set(root,group)
 }
 for(const [root,group] of chains){
  // Stable across devices, distinct from the original and daily IDs.
  const key=root.slice(0,24)+'eeeeeeeeeeee'
  const latest=group.reduce((a,b)=>a.d>b.d?a:b)
  if(!byId.has(key)){
   const template={...emptyRoutineDay(latest),id:key,routine:true,repeat:latest.repeat}
   delete template.prevId;delete template.nextId;delete template.spawnSig
   tasks.push(template)
  }
  for(const t of group){
   t.routineId=key;t.repeat=''
   delete t.prevId;delete t.nextId;delete t.spawnSig
  }
 }
}
function manageRoutines(){
 const rows=tasksBySubject(db.tasks.filter(t=>t.routine))
 dlg.innerHTML=title('Rutinler',icon('close','close','Kapat'))+
 '<div class="routine-list">'+rows.map(r=>btn('task:'+r.id,
  '<span class="grow"><b>'+esc(taskTitle(r))+'</b><small>'+esc([taskDetail(r),routineLabel(r)].filter(Boolean).join(' · '))+'</small></span>'+ic('edit'),'soft routine-edit')).join('')+'</div>'
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function taskSig(t){
 const fields=[t.name,t.s,t.d,t.min||0,t.bookId||'',t.picks||[],t.repeat||'',!!t.done]
 if(t.description!=null)fields.push(t.description)
 return JSON.stringify(fields)
}
function nextTask(task,nextId){
 const monthDay=task.repeat==='month'?task.monthDay||date(task.d).getDate():0
 const d=nextRepeatDate(task.d,task.repeat,monthDay)
 if(!d||d>'2099-12-31')return
 const next={...JSON.parse(JSON.stringify(task)),id:nextId,d,monthDay,done:false,review:false,nextId:'',prevId:task.id}
 for(const p of next.picks||[])delete p.checked
 next.spawnSig=taskSig(next)
 return next
}
function spawnRepeat(task){
 if(!regularTask(task)||!task.repeat||db.tasks.some(x=>x.id===task.nextId||x.prevId===task.id))return
 const next=nextTask(task,id())
 if(!next)return
 task.nextId=next.id
 db.tasks.push(next)
}
function dropRepeat(task){
 const next=db.tasks.find(t=>t.id===task.nextId)
 if(next&&(next.done||next.spawnSig!==taskSig(next)))return
 task.nextId=''
 if(next)db.tasks=db.tasks.filter(t=>t.id!==next.id)
}
function taskSelection(book,chosen,old){
 const saved=new Map((old.picks||[]).map(p=>[p.lineId,p]))
 const lines=new Map((book?.outline||[]).map(x=>[x.id,x]))
 return [...chosen].filter(([,marks])=>marks.size).map(([lineId,set])=>{
  const line=lines.get(lineId),marks=[...set].sort((a,b)=>a-b)
  const pick=line?{lineId,marks,label:lineName(line),unit:book.unit,single:!!line.single}:{...saved.get(lineId),lineId,marks}
  const prior=saved.get(lineId)
  if(prior&&(!book||book.id===old.bookId)){
   const done=checkedTests(old,prior)
   if(done.size||old.done)pick.checked=marks.filter(n=>done.has(n))
  }else if(old.done)pick.checked=[]
  return pick
 })
}
/* One day field and one duration field for every form. */
const dayNames=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz']
const weekdayHead=dayNames.map(name=>'<span class="planner-weekday">'+name+'</span>').join('')
function dateField(label,name,value,{min='2020-01-01',max='2099-12-31',steps=false,fixed=false}={}){
 const step=(n,text)=>steps?`<button type="button" data-step="${n}" aria-label="${text}">${n<0?'‹':'›'}</button>`:''
 return `<div class="date-field" data-min="${min}" data-max="${max}"><span id="${name}Label">${label}</span><input type="hidden" name="${name}" value="${esc(value)}"><div>${step(-1,'Önceki gün')}<button type="button" class="date-open" aria-expanded="false" aria-describedby="${name}Label" ${fixed?'disabled':''}></button>${step(1,'Sonraki gün')}</div></div><div class="date-panel" hidden></div>`
}
function bindDate(form,name,change=()=>{}){
 const input=form.querySelector('[name="'+name+'"]'),field=input.parentElement,panel=field.nextElementSibling,open=field.querySelector('.date-open')
 const {min,max}=field.dataset
 let month
 function show(on){panel.hidden=!on;open.setAttribute('aria-expanded',String(on));month=periodStart(1,input.value);draw()}
 function pick(d){input.value=d;month=periodStart(1,d);draw();change(d)}
 function draw(){
  const d=input.value
  open.textContent=fmt(d,{day:'numeric',month:'long',weekday:'short',...(d.slice(0,4)===now().slice(0,4)?{}:{year:'numeric'})})
  for(const b of field.querySelectorAll('[data-step]'))b.disabled=+b.dataset.step<0?d<=min:d>=max
  if(panel.hidden)return
  const cal=calendar(1,month)
  panel.innerHTML=`${now()!==day(new Date())?'<small>Çalışma günü 06.00’da değişir.</small>':''}<div class="calendar-nav"><button type="button" class="soft" data-month="-1" aria-label="Önceki ay" ${cal.from<=min?'disabled':''}>‹</button><b>${esc(cal.label)}</b><button type="button" class="soft" data-month="1" aria-label="Sonraki ay" ${cal.next>max?'disabled':''}>›</button></div><div class="planner-days review-days">${weekdayHead}${'<span aria-hidden="true"></span>'.repeat((date(cal.from).getDay()+6)%7)}${cal.dates.map(x=>`<button type="button" class="review-day planner-day ${x===d?'selected':''} ${x===now()?'today':''}" data-date="${x}" aria-pressed="${x===d}" aria-label="${esc(fmt(x,{day:'numeric',month:'long',year:'numeric'}))}" ${x<min||x>max?'disabled':''}>${date(x).getDate()}</button>`).join('')}</div>`
  for(const b of panel.querySelectorAll('[data-month]'))b.onclick=()=>{
   month=periodStart(1,month,+b.dataset.month);draw()
   panel.querySelector('[data-month="'+b.dataset.month+'"]').focus({preventScroll:true})
  }
  for(const b of panel.querySelectorAll('[data-date]'))b.onclick=()=>{pick(b.dataset.date);show(false);open.focus({preventScroll:true})}
 }
 for(const b of field.querySelectorAll('[data-step]'))b.onclick=()=>pick(add(input.value,+b.dataset.step))
 open.onclick=()=>{show(panel.hidden);if(!panel.hidden)panel.scrollIntoView({block:'nearest'})}
 draw()
 return show
}
const wheels='<div class="rollers">'+[['Saat','saat'],['Dakika','dk']].map(([name,unit])=>'<div><div role="spinbutton" aria-label="'+name+'" tabindex="0" aria-valuemin="0"></div><b>'+unit+'</b></div>').join('')+'</div>'
// The hour and minute columns behind every duration and clock. `change` hears the minutes, never above `limit`.
function bindWheels(box,change,limit=1440){
 const columns=[...box.querySelectorAll('[role=spinbutton]')],values=[0,0]
 function draw(){
  for(const [i,wheel] of columns.entries()){
   wheel.setAttribute('aria-valuenow',values[i])
   wheel.setAttribute('aria-valuetext',values[i]+(i?' dakika':' saat'))
   wheel.querySelector('.current')?.classList.remove('current')
   wheel.children[values[i]].classList.add('current')
  }
 }
 const align=i=>{columns[i].scrollTop=values[i]*columns[i].firstElementChild.offsetHeight}
 function select(i,n){
  values[i]=Math.max(0,Math.min(n,columns[i].children.length-1))
  if(values[0]*60+values[1]>limit){
   // The other column gives way.
   if(i&&values[0]){values[0]--;align(0)}else{values[1]=limit%60;align(1)}
  }
  draw();change(values[0]*60+values[1])
 }
 function read(i){
  const wheel=columns[i]
  if(!wheel.offsetHeight)return
  const n=Math.round(wheel.scrollTop/wheel.firstElementChild.offsetHeight)
  if(values[i]!==n)select(i,n)
 }
 columns.forEach((wheel,i)=>{
  const max=i?59:Math.floor(limit/60)
  wheel.setAttribute('aria-valuemax',max)
  wheel.innerHTML=Array.from({length:max+1},(_,n)=>'<span aria-hidden="true">'+pad(n)+'</span>').join('')
  wheel.onscroll=()=>read(i)
  wheel.onclick=e=>{if(e.target!==wheel){select(i,Number(e.target.textContent));align(i)}}
  wheel.onkeydown=e=>{
   const n=values[i],keys={ArrowUp:n+1,ArrowDown:n-1,PageUp:n+5,PageDown:n-5,Home:0,End:max}
   if(!Object.hasOwn(keys,e.key))return
   e.preventDefault();select(i,keys[e.key]);align(i)
  }
 })
 return {set(minutes){values[0]=Math.floor(minutes/60);values[1]=minutes%60;draw();align(0);align(1)},read(){read(0);read(1)}}
}
// The hidden input holds minutes, or HH:MM for a clock; empty means not chosen.
function durationField(label,name,value,{clock=false,clear='Süreyi kaldır'}={}){
 return `<div class="duration-field" ${clock?'data-clock':''}><span id="${name}Label">${label}</span><input type="hidden" name="${name}" value="${value||''}"><button type="button" class="wheel-open" aria-expanded="false" aria-labelledby="${name}Label ${name}Value">${ic('clock')}<span id="${name}Value"></span></button></div><div class="wheel-panel" hidden>${wheels}<div class="row">${clear?'<button type="button" class="text">'+clear+'</button>':'<span></span>'}<button type="button" class="soft">Bitti</button></div></div>`
}
function bindDuration(form,name){
 const input=form.querySelector('[name="'+name+'"]'),field=input.parentElement,panel=field.nextElementSibling,open=field.querySelector('.wheel-open')
 const clock='clock' in field.dataset
 function set(minutes){
  input.value=minutes==null?'':clock?wall(minutes*60000):minutes||''
  open.querySelector('span').textContent=(clock?input.value:taskTime(+input.value))||'Seç'
 }
 const roll=bindWheels(panel,set,clock?1439:1440)
 function close(){panel.hidden=true;open.setAttribute('aria-expanded','false');open.focus({preventScroll:true})}
 open.onclick=()=>{
  if(!panel.hidden)return close()
  panel.hidden=false;open.setAttribute('aria-expanded','true')
  const at=new Date(),minutes=!clock?+input.value:input.value?input.value.split(':').reduce((h,m)=>h*60+ +m,0):at.getHours()*60+at.getMinutes()
  roll.set(minutes);set(minutes)
  panel.scrollIntoView({block:'nearest'})
 }
 const clear=panel.querySelector('.text')
 if(clear)clear.onclick=()=>{set(null);close()}
 panel.querySelector('.soft').onclick=()=>{roll.read();close()}
 open.querySelector('span').textContent=(clock?input.value:taskTime(+input.value))||'Seç'
}
function editTask(o,put,remove,topic=false){
 if(topic)return planReview(o,data=>{put(data);return 'Tekrar planı kaydedildi'},remove)
 const s=o.s??19,chosen=new Map((o.picks||[]).map(p=>[p.lineId,new Set(p.marks)]))
 const routine=!!o.routine
 const frequency=o.repeat==='week'&&o.days?.length?'custom':o.repeat
 const plan=Object.entries({...repeatKinds,custom:'Belirli günler'}).map(([k,label])=>`<option value="${k}" ${frequency===k?'selected':''}>${label}</option>`).join('')
 const original=taskDescription(o)
 modal(routine?(remove?'Rutini düzenle':'Yeni rutin'):(remove?'Görevi düzenle':'Yeni görev'),`
  <div class="task-fields">
   <label>Ders<span class="task-course"><span id="taskCourse"></span><select name="s">${courseOptions(s)}</select></span></label>
   <div class="task-source">
    <label>Kaynak<select name="bookId">${sourceOptions(s,o)}</select></label>
    <button type="button" id="taskChoose" hidden></button>
    <div id="taskSummary" hidden></div>
   </div>
   <label id="taskDescription">Görev açıklaması<input name="description" maxlength="100" value="${esc(original)}" placeholder="Örn. Paragraf sorularını çöz"></label>
   <div class="task-plan">
    ${dateField(routine?'Başlangıç':'Tarih','d',o.d||now(),{fixed:!!o.done})}
    ${durationField('Hedef süre','min',o.min)}
   </div>
   ${routine?`<label>Sıklık<select name="repeat">${plan}</select></label>
   <div class="routine-week" role="group" aria-label="Haftanın günleri" hidden>${dayNames.map((name,i)=>'<button type="button" class="soft" aria-pressed="'+!!o.days?.includes(i)+'">'+name+'</button>').join('')}</div>
   <label class="check-line"><input type="checkbox" name="ends" ${o.until?'checked':''}>Bitiş tarihi seç</label>
   <div id="routineEnd" hidden>${dateField('Son gün','until',o.until||o.d||now())}</div>`:''}
  </div>`,f=>{
   const book=oneBook(f.bookId),keep=els.bookId.value===initialBook
   const picks=taskSelection(book,chosen,o),min=Number(f.min||0)
   if(!Number.isInteger(min)||min<0||min>1440||f.min&&min===0)return error('Hedef süre 1 ile 1440 dakika arasında olmalı.')
   const source=linkBook(f,o)
   if(f.bookId==='previous'&&keep)source.bookId=o.bookId||''
   const custom=routine&&f.repeat==='custom'
   const days=custom?Array.from(form.querySelectorAll('.routine-week button')).flatMap((b,i)=>b.getAttribute('aria-pressed')==='true'?[i]:[]):null
   if(custom&&!days.length)return error('En az bir gün seç.')
   if(custom)f.repeat='week'
   const until=routine&&f.ends?f.until:null
   if(until&&until<f.d)return error('Son gün başlangıçtan önce olamaz.')
   if(custom&&until&&!days.some(i=>add(f.d,(i-(date(f.d).getDay()+6)%7+7)%7)<=until))return error('Bu aralıkta seçtiğin günlerden biri olmalı.')
   if(!subjects[+f.s]||routine&&!repeatKinds[f.repeat])return error('Ders ve sıklığı kontrol et.')
   const lineId=picks.length===1?picks[0].lineId:!picks.length&&keep&&!o.picks?.length?o.lineId||'':''
   const line=book?.outline?.find(x=>x.id===lineId)
   const lineLabel=line?lineName(line):picks[0]?.label&&picks.length===1?picks[0].label:lineId===o.lineId?o.lineLabel||'':''
   const description=f.description
   const row={description,name:description||source.src||'',d:o.done?o.d:f.d,...source,lineId,lineLabel,picks,min,repeat:routine?f.repeat:'',review:!!o.review,done:!!o.done,...(routine?{routine:true,days,until}:{})}
   if(o.d!==row.d||o.repeat!==row.repeat)row.monthDay=0
   if(!routine)updateTaskProgress(row)
   if(o.done&&!row.done&&db.topics.some(x=>x.link===o.id))return error('Önce görevdeki tamamlamayı geri al.')
   const wasDone=o.done
   put(row)
   if(o.id&&row.done&&!wasDone)spawnRepeat(o)
   if(o.id&&!row.done&&wasDone)dropRepeat(o)
   if(page==='planlayici'&&relevant(row.s))planDate=row.d
   const linked=o.done&&db.topics.find(x=>x.link===o.id)
   if(linked)Object.assign(linked,{name:row.name,s:row.s,bookId:row.bookId,src:row.src,lineId:row.lineId,lineLabel:row.lineLabel})
  },remove,remove?'Kaydet':routine?'Rutin ekle':'Görev ekle')
 const form=dlg.querySelector('form'),els=form.elements,initialBook=els.bookId.value
 const choose=$('#taskChoose'),summary=$('#taskSummary')
 form.classList.add('task-editor')
 bindDate(form,'d');bindDuration(form,'min')
 if(routine){
  const week=form.querySelector('.routine-week'),end=$('#routineEnd')
  const showEnd=bindDate(form,'until')
  for(const b of week.children)b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')
  els.repeat.onchange=()=>{week.hidden=els.repeat.value!=='custom'}
  els.ends.onchange=()=>{
   end.hidden=!els.ends.checked
   if(!end.hidden&&els.until.value<els.d.value){els.until.value=els.d.value;showEnd(false)}
  }
  els.repeat.onchange();els.ends.onchange()
 }
 function update(){
  const book=oneBook(els.bookId.value),picks=taskSelection(book,chosen,o)
  $('#taskCourse').innerHTML=ic(courses[+els.s.value][2]||'book')
  $('#taskCourse').style.color=colors[+els.s.value]
  els.bookId.options[0].textContent=els.bookId.options.length>1?'Kaynak seç (isteğe bağlı)':'Kaynak eklenmemiş'
  const canPick=book?.outline?.some(x=>!x.flat||!x.single)
  choose.hidden=!canPick
  choose.innerHTML=ic(picks.length?'edit':'plus')+(picks.length?'Seçimi düzenle':book?.unit==='test'?'Bölüm ve test seç':'Bölüm ve birim seç')
  els.description.placeholder=els.bookId.value?'İsteğe bağlı':'Örn. Paragraf sorularını çöz'
  summary.hidden=!picks.length
  summary.innerHTML=picks.map((p,i)=>`<div>${esc(taskPickText(p,book,o))}<button type="button" data-remove-pick="${i}" aria-label="${esc(taskPickText(p,book,o))} seçimini kaldır">${ic('close')}</button></div>`).join('')
  summary.onclick=e=>{
   const button=e.target.closest('[data-remove-pick]')
   if(!button)return
   const index=+button.dataset.removePick
   chosen.delete(picks[index].lineId);update()
   ;(summary.querySelector('button')||(!choose.hidden?choose:els.description)).focus()
  }
  $('#error').hidden=true
 }
 sourceWire(o)
 function changeSource(){chosen.clear();update()}
 els.s.addEventListener('change',changeSource)
 els.bookId.addEventListener('change',changeSource)
 choose.onclick=()=>pickTaskTests(form,oneBook(els.bookId.value),chosen,o,update)
 update()
}
function pickTaskTests(form,book,chosen,old,update){
 if(!book)return
 const draft=new Map([...chosen].map(([key,marks])=>[key,new Set(marks)]))
 const rows=book.outline.filter(x=>!x.flat||!x.single)
 const prev=dlg.scrollTop,heading=dlg.querySelector('.title')
 const panel=document.createElement('section')
 panel.className='task-browser'
 panel.innerHTML=`<div class="row"><h2>${esc(book.name)}</h2><button type="button" class="icon" aria-label="Seçimden vazgeç">${ic('close')}</button></div>
  <input type="search" aria-label="Bölüm veya konu ara" placeholder="Bölüm veya konu ara" ${rows.length<6?'hidden':''}>
  <div class="task-lines"></div>
  <div class="row"><button type="button" class="text">Temizle</button><button type="button" class="primary"></button></div>`
 heading.hidden=form.hidden=true
 dlg.append(panel)
 const list=panel.querySelector('.task-lines'),filter=panel.querySelector('input'),done=panel.querySelector('.primary'),clear=panel.querySelector('.text')
 function unbind(){
  dlg.removeEventListener('cancel',cancel)
  dlg.removeEventListener('close',unbind)
 }
 function leave(){
  unbind()
  panel.remove();heading.hidden=form.hidden=false
  $('#taskChoose')?.focus({preventScroll:true});dlg.scrollTop=prev
 }
 function cancel(e){e.preventDefault();leave()}
 dlg.addEventListener('cancel',cancel)
 dlg.addEventListener('close',unbind)
 panel.querySelector('.icon').onclick=leave
 done.onclick=()=>{
  chosen.clear()
  for(const [key,value] of draft)chosen.set(key,value)
  update();leave()
 }
 function count(){
  const n=sum([...draft.values()].map(m=>m.size))
  clear.disabled=!n
  done.textContent=n?'Seçimi uygula ('+n+')':'Bitti'
 }
 function draw(){
  const query=simpleText(filter.value)
  list.replaceChildren()
  for(const line of rows){
   const label=lineName(line)
   if(query&&!simpleText(label).includes(query))continue
   const marks=draft.get(line.id)||new Set()
   const block=document.createElement('div')
   block.innerHTML=`<button type="button" class="task-line"><span>${esc(label)}<small></small></span><span></span></button><div hidden></div>`
   const toggle=block.firstElementChild,grid=block.lastElementChild
   let start=Math.floor(((marks.values().next().value||1)-1)/pageSize)*pageSize
   if(start>=line.total)start=0
   function status(){
    toggle.querySelector('small').textContent=line.single?'':marks.size?selectedRanges([...marks]):line.total+' '+book.unit
    toggle.lastElementChild.innerHTML=marks.size?ic('check'):line.single?ic('plus'):'⌄'
    toggle.classList.toggle('picked',!!marks.size)
    toggle.setAttribute(line.single?'aria-pressed':'aria-expanded',String(line.single?!!marks.size:!grid.hidden))
   }
   function mark(n){
    if(marks.has(n))marks.delete(n);else marks.add(n)
    if(marks.size)draft.set(line.id,marks);else draft.delete(line.id)
    status();count()
   }
   function numbers(){
    const end=Math.min(start+pageSize,line.total)
    grid.innerHTML=(line.total>pageSize?`<div class="row"><button type="button" aria-label="Önceki testler" ${!start?'disabled':''}>‹</button><small>${start+1}–${end} / ${line.total}</small><button type="button" aria-label="Sonraki testler" ${end===line.total?'disabled':''}>›</button></div>`:'')+
     '<div class="task-numbers">'+Array.from({length:end-start},(_,i)=>{
      const n=start+i+1
      return `<button type="button" data-number="${n}" aria-label="${esc(label+' · '+book.unit+' '+n)}" aria-pressed="${marks.has(n)}">${n}</button>`
     }).join('')+'</div>'
    grid.querySelectorAll('.row button').forEach((btn,i)=>btn.onclick=()=>{
     start+=i?pageSize:-pageSize;numbers();grid.querySelector('[data-number]').focus()
    })
    for(const btn of grid.querySelectorAll('[data-number]'))btn.onclick=()=>{
     const n=+btn.dataset.number
     mark(n);btn.setAttribute('aria-pressed',String(marks.has(n)))
    }
   }
   toggle.onclick=()=>{
    if(line.single)return mark(1)
    grid.hidden=!grid.hidden
    if(!grid.hidden)numbers()
    status()
   }
   list.append(block);status()
   if(!line.single&&(line.id===old.lineId||rows.length===1))toggle.click()
  }
  if(!list.children.length)list.innerHTML=empty('Eşleşen konu yok.')
  list.scrollTop=0;count()
 }
 filter.oninput=draw
 clear.onclick=()=>{draft.clear();draw()}
 draw();dlg.scrollTop=0
 panel.querySelector('.icon').focus({preventScroll:true})
}
function checkedTests(task,pick){
 return new Set(pick.checked??(task.done?pick.marks:[]))
}
function taskProgress(task){
 let count=0,total=0
 for(const pick of task.picks||[]){
  total+=pick.marks.length
  count+=checkedTests(task,pick).size
 }
 return {count,total}
}
function updateTaskProgress(task){
 const {total,count}=taskProgress(task)
 if(total)task.done=count===total
}
function setTaskTest(task,i,n){
 const pick=task.picks?.[i]
 if(!pick?.marks.includes(n))return false
 const wasDone=task.done,checks=checkedTests(task,pick)
 if(checks.has(n))checks.delete(n);else checks.add(n)
 // Old completed records have no explicit per-test state.
 if(wasDone)for(const p of task.picks)p.checked??=[...p.marks]
 pick.checked=[...checks].sort((a,b)=>a-b)
 task.sourceApplied=true
 applyTaskMarks(db,task,pick,[n],checks.has(n))
 updateTaskProgress(task)
 if(!wasDone&&task.done)spawnRepeat(task)
 if(wasDone&&!task.done)dropRepeat(task)
 return true
}
function completeTaskTests(t){
 if(t.done||!taskProgress(t).total)return false
 for(const pick of t.picks){
  const checks=checkedTests(t,pick)
  const missing=pick.marks.filter(n=>!checks.has(n))
  pick.checked=[...new Set(pick.marks)].sort((a,b)=>a-b)
  if(missing.length)applyTaskMarks(db,t,pick,missing,true)
 }
 t.sourceApplied=true
 updateTaskProgress(t)
 if(t.done)spawnRepeat(t)
 return t.done
}
function completeTask(key){
 const t=taskById(key,true)
 if(!t||t.done)return
 if(!taskProgress(t).total)return act('toggle',key)
 if(!completeTaskTests(t))return
 dlg.close();save();render();toast('Görev tamamlandı')
}
function toggleTaskCompletion(key){
 const t=taskById(key,true)
 if(!t)return
 if(!t.done)return completeTask(key)
 if(!taskProgress(t).total)return act('toggle',key)
 if(db.topics.some(x=>x.link===key&&x.checks.some(Boolean))&&
    !confirm('Bu göreve bağlı tekrarlar ve işaretleri de silinecek. Geri al?'))return
 for(const pick of t.picks){
  const checked=[...checkedTests(t,pick)]
  pick.checked=[]
  applyTaskMarks(db,t,pick,checked,false)
 }
 t.done=false;t.sourceApplied=true
 dropRepeat(t)
 db.topics=db.topics.filter(x=>x.link!==key)
 if(dlg.open)dlg.close()
 save();render();toast('Görev geri alındı')
}
function toggleTaskTest(key,i,n){
 const t=taskById(key,true)
 if(!t)return
 const wasDone=t.done
 if(wasDone&&db.topics.some(x=>x.link===key&&x.checks.some(Boolean))&&
    !confirm('Bu göreve bağlı tekrarlar ve işaretleri de silinecek. Geri al?'))return
 if(!setTaskTest(t,i,n))return
 if(wasDone&&!t.done)db.topics=db.topics.filter(x=>x.link!==key)
 save();render()
 const scroll=dlg.scrollTop
 openTask(key)
 dlg.scrollTop=scroll
 dlg.querySelector('[data-act="task-test:'+CSS.escape(key)+':'+i+':'+n+'"]')?.focus({preventScroll:true})
}
function taskRemaining(t,book,count,total){
 const unit=book?.unit||t.picks[0]?.unit||'test'
 return (total-count)+' '+unit+(count?' kaldı':'')
}
function taskChecklist(t,book){
 const {count,total}=taskProgress(t)
 return `<div class="test-work">
  <b>${esc(book?.name||t.src||'Testler')}</b>
  <div class="test-summary" role="status"><span>${total} ${esc(book?.unit||t.picks[0]?.unit||'test')}</span><strong>${t.done?'Tümü tamamlandı':count?(total-count)+' kaldı':'Başlanmadı'}</strong></div>
  <progress value="${count}" max="${total}" aria-label="Görev ilerlemesi"></progress>
  ${t.picks.map((p,i)=>{
   const line=book?.outline?.find(x=>x.id===p.lineId),unit=book?.unit||p.unit||'test'
   const label=line?lineName(line):p.label||(t.lineId===p.lineId&&t.lineLabel)||'Bölüm '+(i+1)
   const done=checkedTests(t,p)
   const single=line?.single??p.single
   return `<div class="test-section">${single?'':'<small>'+esc(label)+'</small>'}<div class="test-grid">
    ${p.marks.map(n=>`<button type="button" class="${single?'single':''}" data-act="task-test:${esc(t.id)}:${i}:${n}" aria-pressed="${done.has(n)}" aria-label="${esc(single?label:label+' · '+unit+' '+n)}">${single?esc(label):n}${done.has(n)?ic('check'):''}</button>`).join('')}
   </div></div>`
  }).join('')}
 </div>`
}
function openTask(id){
 const t=taskById(id)
 if(!t)return
 const book=oneBook(t.bookId),tests=taskProgress(t).total
 const desc=taskDescription(t),source=tests?'':taskDetail(t,false)
 const routine=routineTemplate(t)
 const meta=[fmt(t.d,{weekday:'short',day:'numeric',month:'long',year:'numeric'}),taskTime(t.min),routine?routineLabel(routine):repeatLabel(t.repeat)].filter(Boolean)
 dlg.innerHTML=title(t.done?'Tamamlandı':'Görev ayrıntıları',btn('close','Kapat','soft task-close'))+`<div class="task-sheet">
  <div class="left">${tile(t.s)}<div class="grow"><b>${esc(subjects[t.s])}</b><small>${esc(meta.join(' · '))}</small></div></div>
  ${desc?'<div class="task-desc">'+esc(desc)+'</div>':''}
  ${source&&source!==desc?'<small class="task-desc">'+esc(source)+'</small>':''}
  ${tests?taskChecklist(t,book):''}
  <div class="task-actions">${routine?btn('task:'+routine.id,ic('edit')+'Rutini düzenle'):btn('task:'+id,ic('edit')+'Düzenle')}${t.done||t.routineId?'':btn('move-task:'+id,ic('calendar')+'Başka güne taşı')}</div>
  ${btn('task-toggle:'+id,t.done?'Geri al':ic('check')+'Görev Tamamlandı',t.done?'soft task-complete':'primary task-complete')}</div>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function moveTask(id){
 const t=db.tasks.find(x=>x.id===id)
 if(!t||t.done||!regularTask(t))return
 modal('Başka güne taşı',`<div class="move-task-summary"><b>${dot(t.s)}${esc(taskTitle(t))}</b><small>${esc(taskDetail(t))}</small></div><div class="move-task-date">${dateField('Yeni gün','d',t.d)}</div>`,f=>{
  if(!moveTaskTo(t.id,f.d,false))return error('Bu görevi o güne taşıyamadım.')
  return 'Görev taşındı'
 },'','Taşı')
 // The day is all there is to choose here, so the calendar stands open.
 bindDate(dlg.querySelector('form'),'d')(true)
}
// Distribute only the elapsed time. Rounding at cumulative boundaries conserves milliseconds.
function timeShares(total,weights){
 const weight=sum(weights),seconds=Math.floor(total/1000),fraction=total%1000
 let prev=0,acc=0
 return weights.map((w,i)=>{
  acc+=w
  const end=i===weights.length-1?total:Math.round(seconds*acc/weight)*1000+Math.round(fraction*acc/weight)
  const part=end-prev
  prev=end
  return part
 })
}
function finishCourses(){
 const available=[...groups().flatMap(([,ids])=>ids),19],today=now()
 const quick=new Set()
 function suggest(s){
  if(s!==19&&available.includes(s)&&quick.size<3)quick.add(s)
 }
 for(const t of [...db.tasks.filter(regularTask),...routineDays(today)])if(!t.done&&t.d===today)suggest(t.s)
 for(const r of db.sessions){
  if(quick.size===3)break
  for(const part of r.sources||r.subjects||[r])suggest(part.s)
 }
 for(const s of [0,1,geometryId])suggest(s)
 const option=s=>`<button type="button" data-course="${s}">${dot(s)}${esc(subjects[s])}</button>`
 return `<div class="finish-choices">${[...quick].map(option).join('')}
  <details><summary>Diğer dersler</summary>${available.filter(s=>!quick.has(s)).map(option).join('')}</details></div>`
}
function finishTimer(){
 if(!active())return
 pause()
 const run=timerIdentity(db.timer),ms=sum(capture().map(x=>x.ms))
 if(!ms){db.timer=zero();render();save();if(typeof groupsPresenceChanged==='function')groupsPresenceChanged();return toast('Oturum bitirildi')}
 // Save the paused timer before opening the chooser. Closing it never loses time.
 save();render()
 let kept=ms,shown=()=>{}
 const exam=clockExam()
 dlg.innerHTML=title(exam?'Denemeyi bitir':'Ders seç',icon('close','close',exam?'Duraklatılmış denemeye dön':'Duraklatılmış oturuma dön'))+
  `<div class="finish-time"><strong id="finishTime">${digital(ms)}</strong>${ms>=60000?'<button type="button" class="text" id="finishEdit" aria-expanded="false">Süreyi kısalt</button>':''}</div>
  <div class="wheel-panel" id="finishWheels" hidden>${wheels}</div>`+(exam?examFinish():finishCourses())+'<button type="button" class="red finish-drop" id="finishDrop">Kaydetmeden sil</button>'
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
 if(exam){shown=bindExamFinish(run,()=>kept);shown()}
 // A forgotten timer loses time from its end. The full time stays untouched until a course is chosen.
 const shorten=$('#finishEdit'),box=$('#finishWheels'),most=Math.floor(ms/60000)
 if(shorten)shorten.onclick=()=>{
  box.hidden=!box.hidden
  shorten.setAttribute('aria-expanded',String(!box.hidden))
  shorten.textContent=box.hidden?'Süreyi kısalt':'Bitti'
  if(!box.hidden)bindWheels(box,minutes=>{
   kept=minutes>=most?ms:Math.max(1,minutes)*60000
   $('#finishTime').textContent=digital(kept);shown()
  },most).set(Math.floor(kept/60000))
 }
 const drop=()=>{
  if(timerIdentity(db.timer)===run&&!db.timer.start)db.timer=zero()
  if(typeof groupsPresenceChanged==='function')groupsPresenceChanged()
  return 'Süre silindi'
 }
 $('#finishDrop').onclick=()=>{
  if(ms>=60000)return modal('Süreyi sil','<p>'+digital(ms)+' kaydedilmeden silinecek. Bu işlemi geri alamazsın.</p>',()=>{const text=drop();pwaTimerStateChanged();return text},'','Sil')
  const text=drop();dlg.close();save();render();pwaTimerStateChanged();toast(text)
 }
 // Closed without a choice, the session stays paused; the group hears of the break.
 dlg.addEventListener('close',()=>{if(db&&active()&&!db.timer.start&&typeof groupsPresenceChanged==='function')groupsPresenceChanged()},{once:true})
 for(const button of dlg.querySelectorAll('[data-course]'))button.onclick=()=>{
  const parts=firstPart(db.timer.parts,kept)
  if(!recordTimer(run,+button.dataset.course,kept))return dlg.close()
  if(typeof queueGroupCredit==='function')queueGroupCredit(run,parts,+button.dataset.course)
  dlg.close();save();render();pwaTimerStateChanged();if(typeof groupsPresenceChanged==='function')groupsPresenceChanged()
  toast('Oturum kaydedildi')
 }
}
function firstPart(parts,ms){
 const out=[]
 for(const [a,b,...rest] of parts){
  if(ms<=0)break
  const end=Math.min(b,a+ms)
  out.push([a,end,...rest]);ms-=end-a
 }
 return out
}
function recordTimer(run,s,kept=Infinity){
 if(!run||timerIdentity(db.timer)!==run||db.timer.start||!subjects[s]||db.sessions.some(r=>r.timerRun===run))return false
 const exam=clockExam(),name=exam&&examLabel(clockShape(exam))
 const records=capture({...db.timer,parts:firstPart(db.timer.parts,kept)}).map(({d,ms,spans,subjects})=>({id:id(),d,ms,spans,...(exam?{s:subjects.reduce((a,b)=>b.ms>a.ms?b:a).s,subjects,exam:name}:{s}),timerRun:run}))
 if(!records.length)return false
 db.sessions.unshift(...records.reverse())
 db.timer=zero()
 return true
}
function reviewSuggestions(s,bookId,query){
 const chosenBook=bookId&&oneBook(bookId),books=chosenBook?[chosenBook]:matching(s)
 const sources=books.flatMap(b=>(b.outline||[]).filter(x=>!x.flat).map(x=>({name:x.name,s:b.s===19?s:b.s,bookId:b.id,lineId:x.id,detail:b.name+(x.chapter?' · '+x.chapter:'')})))
 const ids=s===19?[...new Set(groups().flatMap(([,ids])=>ids))]:[s]
 const catalog=ids.flatMap(i=>topicList(i).map(name=>({name,s:i,detail:subjects[i]})))
 return [...sources,...catalog].filter(x=>topicMatches(x.name,query)||topicMatches(x.name+' '+x.detail,query))
}
function reviewCalendarHTML(month,chosen,original,today){
 const cal=calendar(1,month)
 const blank='<span aria-hidden="true"></span>'.repeat((date(cal.from).getDay()+6)%7)
 const cells=cal.dates.map(d=>{
  const selected=chosen.has(d),done=chosen.get(d)===true
  const disabled=done||d<today&&!original.has(d)
  return `<button type="button" class="review-day planner-day ${selected?'selected':''} ${d===today?'today':''} ${done?'review-done':''}" data-review-date="${d}" aria-pressed="${selected}" aria-label="${esc(fmt(d,{day:'numeric',month:'long',year:'numeric'})+(done?' · Tamamlandı':''))}" ${disabled?'disabled':''}>${date(d).getDate()}${done?ic('check'):''}</button>`
 }).join('')
 const earliest=[today,...original.keys()].sort()[0]
 const min=periodStart(1,earliest)
 return `<div class="calendar-nav"><button type="button" class="soft" data-review-month="-1" aria-label="Önceki ay" ${cal.from<=min?'disabled':''}>‹</button><b>${esc(cal.label)}</b><button type="button" class="soft" data-review-month="1" aria-label="Sonraki ay" ${cal.from>='2099-12-01'?'disabled':''}>›</button></div><div class="planner-days review-days">${weekdayHead+blank+cells}</div>`
}
function planReview(o,put,remove='',flow=null){
 const oldBook=oneBook(o.bookId),oldLine=oldBook?.outline?.find(x=>x.id===o.lineId&&!x.flat)
 const original=reviewMap(o),chosen=new Map(original)
 if(!chosen.size){const start=o.d&&o.d>=now()?o.d:now();chosen.set(start,false)}
 let month=periodStart(1,[...chosen.keys()].find(d=>d>=now())||now())
 let s=o.s??19,lineId=oldLine?.id||'',lineNameValue=oldLine?.name||'',oldLineMissing=!!o.lineId&&!oldLine
 modal(remove?'Tekrarı düzenle':'Yeni tekrar',
  (flow?flow.header:'')+subject(s)+
  '<div class="review-topic-field">'+field('Konu','name',o.name||oldLine?.name||'','text','required autocomplete="off" placeholder="Konu ara veya yaz" aria-describedby="reviewTopicHelp"')+
  '<small id="reviewTopicHelp">Yazabilir, önerilerden veya eklediğin kaynaklardan seçebilirsin.</small><div id="reviewSuggestions" class="review-suggestions" hidden></div></div>'+
  sourcePicker(s,o)+
  '<section class="review-calendar"><div class="row"><b>Tekrar günleri</b><span id="reviewDateCount" class="pill" aria-live="polite"></span></div><div class="review-quick"><small>Bugünden</small><button type="button" class="soft" data-offset="1">+1 gün</button><button type="button" class="soft" data-offset="7">+7 gün</button><button type="button" class="soft" data-offset="14">+14 gün</button></div><div id="reviewCalendar"></div><div id="reviewChosen" class="review-chosen"></div></section>',
  f=>{
   if(!chosen.size)return error('En az bir tekrar günü seç.')
   const book=oneBook(f.bookId),rows=book?.outline?.filter(x=>!x.flat&&simpleText(x.name)===simpleText(f.name))||[]
   const line=book?.outline?.find(x=>x.id===lineId&&!x.flat&&simpleText(x.name)===simpleText(lineNameValue)&&simpleText(x.name)===simpleText(f.name))||(rows.length===1?rows[0]:null)
   const info=linkBook({...f,s:+f.s},o)
   if(f.bookId==='previous'&&o.bookId)info.bookId=o.bookId
   const keepMissing=oldLineMissing&&info.bookId===o.bookId&&f.name===o.name
   return put({...info,name:f.name,d:o.d||now(),...reviewRecord(chosen),lineId:line?.id||(keepMissing?o.lineId:''),lineLabel:line?lineName(line):keepMissing?o.lineLabel:''})
  },remove,flow?'Tekrarı kaydet':'Kaydet')
 const form=dlg.querySelector('form'),els=form.elements,topic=els.namedItem('name'),panel=$('#reviewSuggestions')
 if(flow){
  const back=document.createElement('button')
  back.type='button';back.className='soft';back.textContent='Geri';back.onclick=flow.back
  form.lastElementChild.prepend(back)
 }
 function refreshSource(keep=''){
  const prev=keep===o.bookId||keep==='previous'?o:{bookId:keep}
  els.bookId.innerHTML=sourceOptions(+els.s.value,prev)
 }
 function suggest(showEmpty=false){
  if(!topic.value.trim()&&!showEmpty){panel.hidden=true;return}
  const rows=reviewSuggestions(+els.s.value,els.bookId.value,topic.value).slice(0,8)
  panel.hidden=!rows.length
  panel.innerHTML=rows.map((x,i)=>`<button type="button" data-suggestion="${i}"><span>${esc(x.name)}</span><small>${esc(x.detail)}</small></button>`).join('')
  for(const button of panel.querySelectorAll('button')){
   button.onpointerdown=e=>e.preventDefault()
   button.onclick=()=>{
   const item=rows[+button.dataset.suggestion]
   if(+els.s.value===19&&item.s!==19){els.s.value=String(item.s);refreshSource(item.bookId||els.bookId.value)}
   if(item.bookId){
    els.bookId.value=item.bookId;lineId=item.lineId;lineNameValue=item.name;oldLineMissing=false
   }else {lineId='';lineNameValue=''}
   topic.value=item.name;panel.hidden=true
   }
  }
 }
 topic.oninput=()=>{if(topic.value!==lineNameValue){lineId='';lineNameValue=''}suggest()}
 topic.onfocus=()=>suggest(true)
 panel.addEventListener('focusout',e=>{if(e.relatedTarget!==topic&&!panel.contains(e.relatedTarget))panel.hidden=true})
 topic.onblur=e=>{if(!panel.contains(e.relatedTarget))panel.hidden=true}
 els.s.onchange=()=>{lineId='';lineNameValue='';oldLineMissing=false;refreshSource();panel.hidden=true}
 els.bookId.onchange=()=>{
  lineId='';lineNameValue='';oldLineMissing=false;panel.hidden=true
  const b=oneBook(els.bookId.value)
  if(b&&+els.s.value===19&&b.s!==19){els.s.value=String(b.s);refreshSource(b.id)}
  if(b&&!topic.value.trim())suggest(true)
 }
 for(const b of dlg.querySelectorAll('.review-quick button'))b.onclick=()=>{
  const d=add(now(),+b.dataset.offset)
  if(!chosen.has(d))chosen.set(d,false)
  month=periodStart(1,d);drawDates()
 }
 function drawDates(focus=''){
  for(const b of dlg.querySelectorAll('.review-quick button'))b.disabled=chosen.has(add(now(),+b.dataset.offset))
  const cal=$('#reviewCalendar')
  cal.innerHTML=reviewCalendarHTML(month,chosen,original,now())
  $('#reviewDateCount').textContent=chosen.size+' gün'
  $('#reviewChosen').innerHTML=[...chosen].sort(([a],[b])=>a.localeCompare(b)).map(([d,done])=>
   `<button type="button" class="review-chip" data-review-remove="${d}" ${done?'disabled':''} aria-label="${esc(fmt(d,{day:'numeric',month:'long',year:'numeric'})+(done?' · Tamamlandı':' · Tarihi kaldır'))}">${esc(fmt(d,{day:'numeric',month:'short',year:date(d).getFullYear()===date(now()).getFullYear()?undefined:'numeric'}))}${done?ic('check'):ic('close')}</button>`).join('')||'<small>Henüz tarih seçilmedi.</small>'
  for(const button of cal.querySelectorAll('[data-review-date]'))button.onclick=()=>{
   const d=button.dataset.reviewDate
   if(chosen.get(d)===true)return
   if(chosen.has(d))chosen.delete(d);else chosen.set(d,false)
   drawDates('[data-review-date="'+d+'"]')
  }
  for(const button of cal.querySelectorAll('[data-review-month]'))button.onclick=()=>{
   const shift=button.dataset.reviewMonth;month=periodStart(1,month,+shift)
   drawDates('[data-review-month="'+shift+'"]')
  }
  for(const button of $('#reviewChosen').querySelectorAll('[data-review-remove]'))button.onclick=()=>{
   const d=button.dataset.reviewRemove
   if(chosen.get(d)===true)return
   chosen.delete(d);drawDates()
  }
  if(focus)cal.querySelector(focus)?.focus({preventScroll:true})
  if(chosen.size)$('#error').hidden=true
 }
 drawDates()
}
function selectedRanges(numbers){
 const out=[]
 for(const n of [...numbers].sort((a,b)=>a-b)){
  const last=out.at(-1)
  if(last&&last[1]+1===n)last[1]=n
  else out.push([n,n])
 }
 return out.map(([a,b])=>a===b?a:a+'–'+b).join(', ')
}
function recordWork(book,picks){
 const worked=[]
 for(const x of book.outline){
  const selection=picks.get(x.id)
  if(!selection?.size)continue
  x.marks=[...new Set([...marksFor(x),...selection])].sort((a,b)=>a-b)
  if(x.taskMarks)setTaskMarks(x,x.taskMarks.filter(i=>!selection.has(i)))
  x.n=x.marks.length
  const what=x.single?'Tamamlandı':book.unit[0].toLocaleUpperCase('tr')+book.unit.slice(1)+' '+selectedRanges(selection)
  worked.push([x.flat?'':lineName(x),what].filter(Boolean).join(' · '))
 }
 recalc(book)
 return worked
}
function sessionProgress(book,startLine,picks,back,commit,editing=false){
 let line=book.outline.find(x=>x.id===startLine)||book.outline.find(x=>!finished(x))||book.outline[0]
 const pages=new Map()
 const lines=book.outline.map(x=>`<option value="${x.id}" ${x===line?'selected':''}>${esc(lineName(x))}${x.single?'':' · '+x.n+'/'+x.total}</option>`).join('')
 modal('Neleri tamamladın?',flowHeader(1)+
  `<div class="row work-book">${tile(book.s)}<div class="grow"><b>${esc(book.name)}</b><small id="workMeter"></small></div></div>
  ${book.outline.length===1&&line.flat?'':`<label>Bölüm veya konu<select id="workLine">${lines}</select></label>`}
  <div class="session-progress" style="--c:${colors[book.s]}"><div id="workChoices"></div>
  <small id="workHint"></small></div><div id="workSummary" aria-live="polite"></div>`,
  commit,'','Kaynağı ekle')
 const form=dlg.querySelector('form'),area=$('#workChoices'),picker=$('#workLine')
 const prev=document.createElement('button')
 prev.type='button';prev.className='soft';prev.textContent='Geri';prev.onclick=back
 form.lastElementChild.prepend(prev)
 function paint(focus){
  if(!picks.has(line.id))picks.set(line.id,new Set())
  const chosen=picks.get(line.id),prior=new Set(marksFor(line))
  if(!pages.has(line.id)){
   let n=1
   while(prior.has(n))n++
   pages.set(line.id,n>line.total?0:Math.floor((n-1)/pageSize))
  }
  const preview={...line,marks:[...chosen],n:chosen.size}
  area.innerHTML=choices(book,preview,pages)
  for(const el of area.querySelectorAll('button[data-act]')){
   const [act,,,num]=el.dataset.act.split(':'),n=+num
   el.removeAttribute('data-act')
   el.type='button'
   if(act==='testMark'&&prior.has(n)){
    el.classList.add('prior')
    el.setAttribute('aria-label',el.getAttribute('aria-label')+' · daha önce tamamlandı')
   }
   el.onclick=()=>{
    if(act==='testPage')pages.set(line.id,n)
    else if(chosen.has(n))chosen.delete(n)
    else chosen.add(n)
    paint(act==='testMark'?n:null)
   }
   if(focus===n&&act==='testMark')el.focus({preventScroll:true})
  }
  $('#workHint').textContent=prior.size?'Noktalı olanları daha önce tamamladın. Yeniden çalıştıysan tekrar seçebilirsin.':line.single?'Bu adımı bitirdiysen işaretle.':'Bu oturumda tamamladıklarını seç.'
  let delta=0,count=0
  const details=[]
  for(const [idx,x] of book.outline.entries()){
   const sel=picks.get(x.id)
   if(!sel)continue
   const existing=new Set(marksFor(x))
   let added=0
   for(const n of sel)if(!existing.has(n))added++
   delta+=added
   if(picker)picker.options[idx].textContent=lineName(x)+(x.single?(x.n+added?' · Tamamlandı':''):' · '+(x.n+added)+'/'+x.total)
   if(!sel.size)continue
   count+=sel.size
   details.push(`<small>${esc(x.flat?book.name:lineName(x))} · ${x.single?'Tamamlandı':esc(book.unit)+' '+selectedRanges(sel)}</small>`)
  }
  $('#workMeter').textContent='Kaynak ilerlemesi · %'+Math.floor(100*(book.n+delta)/book.total)
  $('#workSummary').innerHTML=count?`<b>Bu oturumda ${count} ${book.outline.some(x=>x.single)?'adım':esc(book.unit)}</b>${details.join('')}`:''
  form.querySelector('.primary').textContent=editing?'Seçimi güncelle':count?'Seçimi ekle':'Yalnızca kaynağı ekle'
 }
 if(picker)picker.onchange=e=>{line=book.outline.find(x=>x.id===e.target.value);paint()}
 paint()
}
function flowHeader(i){
 return `<div class="flow-steps" aria-label="Adım ${i} / 3">${['Kaynak','Oturum','Tekrar'].map((l,j)=>`<span class="${j<i?'reached':''}" ${j+1===i?'aria-current="step"':''}>${l}</span>`).join('')}</div>`
}
