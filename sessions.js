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
function taskSig(t){return JSON.stringify([t.name,t.s,t.d,t.min||0,t.bookId||'',t.picks||[],t.repeat||'',!!t.done])}
function nextTask(task,nextId){
 const monthDay=task.repeat==='month'?task.monthDay||date(task.d).getDate():0
 const d=nextRepeatDate(task.d,task.repeat,monthDay)
 if(!d||d>'2099-12-31')return
 const next={...JSON.parse(JSON.stringify(task)),id:nextId,d,monthDay,done:false,review:false,nextId:'',prevId:task.id}
 next.spawnSig=taskSig(next)
 return next
}
function spawnRepeat(task){
 if(!task.repeat||db.tasks.some(x=>x.id===task.nextId||x.prevId===task.id))return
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
  if(!line)return {...saved.get(lineId),lineId,marks}
  return {lineId,marks,label:lineName(line),unit:book.unit,single:!!line.single}
 })
}
function editTask(o,put,remove,topic=false){
 if(topic)return planReview(o,data=>{put(data);return 'Tekrar planı kaydedildi'},remove)
 const s=o.s??19,chosen=new Map((o.picks||[]).map(p=>[p.lineId,new Set(p.marks)]))
 const plan=Object.entries(repeatKinds).map(([k,label])=>`<option value="${k}" ${o.repeat===k?'selected':''}>${label}</option>`).join('')
 const original=taskDescription(o)
 modal(remove?'Görevi düzenle':'Yeni görev',`
  <div class="task-fields">
   <label>Ders<span class="task-course"><span id="taskCourse"></span><select name="s">${courseOptions(s)}</select></span></label>
   <div class="task-source">
    <label>Kaynak<select name="bookId">${sourceOptions(s,o)}</select></label>
    <button type="button" id="taskChoose" hidden></button>
    <div id="taskSummary" hidden></div>
   </div>
   <label id="taskDescription">Görev açıklaması<input name="description" maxlength="100" value="${esc(original)}" placeholder="Örn. Paragraf sorularını çöz"></label>
   <div class="task-plan">
    ${when(o.d,false)}
    <label>Hedef süre<span class="task-min"><input type="number" min="1" max="1440" inputmode="numeric" name="min" placeholder="İsteğe bağlı" value="${esc(o.min||'')}"><span>dk</span></span></label>
   </div>
   <label>Yinele<select name="repeat"><option value="">Yineleme yok</option>${plan}</select></label>
  </div>`,f=>{
   const book=oneBook(f.bookId),keep=els.bookId.value===initialBook
   const picks=taskSelection(book,chosen,o),min=Number(f.min||0)
   if(!Number.isInteger(min)||min<0||min>1440||f.min&&min===0)return error('Hedef süre 1 ile 1440 dakika arasında olmalı.')
   const source=linkBook(f,o)
   if(f.bookId==='previous'&&keep)source.bookId=o.bookId||''
   if(!source.src&&!f.description&&!picks.length)return error('Görev açıklaması yaz veya kaynak seç.')
   const lineId=picks.length===1?picks[0].lineId:!picks.length&&keep&&!o.picks?.length?o.lineId||'':''
   const line=book?.outline?.find(x=>x.id===lineId)
   const lineLabel=line?lineName(line):picks[0]?.label&&picks.length===1?picks[0].label:lineId===o.lineId?o.lineLabel||'':''
   const description=picks.length?(keep&&o.picks?.length?original:''):f.description
   const row={name:description||source.src||o.name||'',d:o.done?o.d:f.d,...source,lineId,lineLabel,picks,min,repeat:f.repeat||'',review:!!o.review,done:!!o.done}
   if(o.d!==row.d||o.repeat!==row.repeat)row.monthDay=0
   put(row)
   if(page==='planlayici'&&relevant(row.s))planDate=row.d
   const linked=o.done&&db.topics.find(x=>x.link===o.id)
   if(linked)Object.assign(linked,{name:row.name,s:row.s,bookId:row.bookId,src:row.src,lineId:row.lineId,lineLabel:row.lineLabel})
  },remove,remove?'Kaydet':'Görev ekle')
 const form=dlg.querySelector('form'),els=form.elements,initialBook=els.bookId.value
 const choose=$('#taskChoose'),summary=$('#taskSummary'),description=$('#taskDescription')
 form.classList.add('task-editor')
 if(o.done)els.d.readOnly=true
 function update(){
  const book=oneBook(els.bookId.value),picks=taskSelection(book,chosen,o)
  $('#taskCourse').innerHTML=ic(courses[+els.s.value][2]||'book')
  $('#taskCourse').style.color=colors[+els.s.value]
  els.bookId.options[0].textContent=els.bookId.options.length>1?'Kaynak seç (isteğe bağlı)':'Kaynak eklenmemiş'
  const canPick=book?.outline?.some(x=>!x.flat||!x.single)
  choose.hidden=!canPick
  choose.innerHTML=ic(picks.length?'edit':'plus')+(picks.length?'Seçimi düzenle':book?.unit==='test'?'Bölüm ve test seç':'Bölüm ve birim seç')
  description.hidden=els.description.disabled=!!picks.length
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
function openTask(id){
 const t=db.tasks.find(x=>x.id===id)
 if(!t)return
 const book=oneBook(t.bookId),src=book?.name||t.src,desc=taskDescription(t)
 const picks=t.picks?.map(p=>taskPickText(p,book,t))||[]
 const rows=[['Kaynak',src||(picks.length?'Eski kaynak':'')],['Bölüm',!picks.length&&t.lineLabel],['Görev açıklaması',desc],['Tarih',fmt(t.d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})],['Hedef süre',taskTime(t.min)],['Yinele',repeatLabel(t.repeat)||'Yineleme yok']]
 dlg.innerHTML=title('Görev ayrıntıları',icon('close','close','Kapat'))+`<div class="task-sheet">
  <div class="left">${tile(t.s)}<div><b>${esc(subjects[t.s])}</b><small>${t.done?'Tamamlandı':'Bekliyor'}</small></div></div>
  <dl>${rows.filter(([,v])=>v).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}${k==='Kaynak'?picks.map(p=>'<small>'+esc(p)+'</small>').join(''):''}</dd></div>`).join('')}</dl>
  <div class="task-actions">${btn('task:'+id,ic('edit')+'Düzenle')}${t.done?'':btn('move-task:'+id,ic('calendar')+'Başka güne taşı')}${btn('toggle:'+id,t.done?'Geri al':ic('check')+'Tamamla','primary')}</div></div>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function moveTask(id){
 const t=db.tasks.find(x=>x.id===id)
 if(!t||t.done)return
 modal('Başka güne taşı',field('Yeni gün','d',t.d,'date','required min="2020-01-01" max="2099-12-31"'),f=>{
  if(!moveTaskTo(t.id,f.d,false))return error('Bu görevi o güne taşıyamadım.')
  return 'Görev taşındı'
 },'','Taşı')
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
function finishTimer(){
 pause()
 const timerRun=timerIdentity(db.timer),parts=capture(),ms=sum(parts.map(x=>x.ms)),kept=db.timer.s
 if(!ms){db.timer=zero();db.timer.s=kept;render();save();return toast('Oturum bitirildi')}
 const records=parts.map(row=>{
  const subjects=row.subjects||[{s:kept,ms:row.ms}]
  const primary=[...subjects].sort((a,b)=>b.ms-a.ms||a.s-b.s)[0]
  const record={id:id(),d:row.d,ms:row.ms,spans:row.spans,s:primary.s,timerRun}
  if(subjects.length>1)record.subjects=subjects
  return record
 })
 db.sessions.unshift(...records.reverse())
 db.timer=zero();db.timer.s=kept
 save();render();if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()
 toast('Oturum kaydedildi')
}
// One topic input accepts free text, catalog suggestions or a source topic.
// Exact source suggestions carry IDs; the same form is reused from the timer
// and on completion of a task that explicitly requested a review.
function reviewSuggestions(s,bookId,query){
 const chosenBook=bookId&&oneBook(bookId),books=chosenBook?[chosenBook]:matching(s)
 const sources=books.flatMap(b=>(b.outline||[]).filter(x=>!x.flat).map(x=>({name:x.name,s:b.s===19?s:b.s,bookId:b.id,lineId:x.id,detail:b.name+(x.chapter?' · '+x.chapter:'')})))
 const ids=s===19?[...new Set(groups().flatMap(([,ids])=>ids))]:[s]
 const catalog=ids.flatMap(i=>topicList(i).map(name=>({name,s:i,detail:subjects[i]})))
 return [...sources,...catalog].filter(x=>topicMatches(x.name,query)||topicMatches(x.name+' '+x.detail,query))
}
function reviewCalendarHTML(month,chosen,original,today){
 const cal=calendar(1,month),head=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(name=>'<span class="planner-weekday">'+name+'</span>').join('')
 const blank='<span aria-hidden="true"></span>'.repeat((date(cal.from).getDay()+6)%7)
 const cells=cal.dates.map(d=>{
  const selected=chosen.has(d),done=chosen.get(d)===true
  const disabled=done||d<today&&!original.has(d)
  return `<button type="button" class="review-day planner-day ${selected?'selected':''} ${d===today?'today':''} ${done?'review-done':''}" data-review-date="${d}" aria-pressed="${selected}" aria-label="${esc(fmt(d,{day:'numeric',month:'long',year:'numeric'})+(done?' · Tamamlandı':''))}" ${disabled?'disabled':''}>${date(d).getDate()}${done?ic('check'):''}</button>`
 }).join('')
 const earliest=[today,...original.keys()].sort()[0]
 const min=periodStart(1,earliest)
 return `<div class="calendar-nav"><button type="button" class="soft" data-review-month="-1" aria-label="Önceki ay" ${cal.from<=min?'disabled':''}>‹</button><b>${esc(cal.label)}</b><button type="button" class="soft" data-review-month="1" aria-label="Sonraki ay" ${cal.from>='2099-12-01'?'disabled':''}>›</button></div><div class="planner-days review-days">${head+blank+cells}</div>`
}
function planReview(o,put,remove='',flow=null){
 const oldBook=oneBook(o.bookId),oldLine=oldBook?.outline?.find(x=>x.id===o.lineId&&!x.flat)
 const original=reviewMap(o),chosen=new Map(original)
 let month=periodStart(1,[...chosen.keys()].find(d=>d>=now())||now())
 let s=o.s??19,lineId=oldLine?.id||'',lineNameValue=oldLine?.name||'',oldLineMissing=!!o.lineId&&!oldLine
 modal(remove?'Tekrarı düzenle':'Yeni tekrar',
  (flow?flow.header:'')+subject(s)+
  '<div class="review-topic-field">'+field('Konu','name',o.name||oldLine?.name||'','text','required autocomplete="off" placeholder="Konu ara veya yaz" aria-describedby="reviewTopicHelp"')+
  '<small id="reviewTopicHelp">Yazabilir, önerilerden veya eklediğin kaynaklardan seçebilirsin.</small><div id="reviewSuggestions" class="review-suggestions" hidden></div></div>'+
  sourcePicker(s,o)+
  '<section class="review-calendar"><div class="row"><b>Tekrar günleri</b><span id="reviewDateCount" class="pill" aria-live="polite"></span></div><small>Takvimden istediğin günleri seç.</small><div id="reviewCalendar"></div><div id="reviewChosen" class="review-chosen"></div></section>',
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
 function drawDates(focus=''){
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
