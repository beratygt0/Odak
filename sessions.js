'use strict'
const repeatKinds={day:'Her gün',week:'Her hafta',biweek:'Her 2 hafta',month:'Her ay'}
function repeatLabel(kind){return repeatKinds[kind]||''}
function nextRepeatDate(d,kind){
 if(kind==='day')return add(d,1)
 if(kind==='week')return add(d,7)
 if(kind==='biweek')return add(d,14)
 if(kind!=='month')return ''
 const t=date(d),dayNum=t.getDate()
 t.setDate(1);t.setMonth(t.getMonth()+1)
 const last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate()
 t.setDate(Math.min(dayNum,last))
 return day(t)
}
function taskSig(t){return JSON.stringify([t.name,t.s,t.d,t.min||0,t.bookId||'',t.picks||[],t.repeat||'',!!t.done])}
function spawnRepeat(task){
 if(!task.repeat||task.nextId)return
 const d=nextRepeatDate(task.d,task.repeat)
 if(!d)return
 const next={...JSON.parse(JSON.stringify(task)),id:id(),d,done:false,nextId:'',prevId:task.id}
 next.spawnSig=taskSig(next)
 task.nextId=next.id
 db.tasks.push(next)
}
function dropRepeat(task){
 const next=db.tasks.find(t=>t.id===task.nextId)
 task.nextId=''
 if(next&&!next.done&&next.spawnSig===taskSig(next))db.tasks=db.tasks.filter(t=>t.id!==next.id)
}
function editTask(o,put,remove,topic=false){
 const s=o.s??19
 if(topic)return planReview(o,data=>{put(data);return 'Tekrar planı kaydedildi'},remove)
 const chosen=new Map((o.picks||[]).map(pick=>[pick.lineId,new Set(pick.marks||[])]))
 const pickPages=new Map()
 modal(remove?'Görevi düzenle':'Yeni görev',
  subject(s)+sourcePicker(s,o)+'<div id="taskPicks" hidden></div>'+
  field('Ne yapacaksın?','name',o.name||'','text','maxlength="100" placeholder="İsteğe bağlı, örn. ilk iki testi çöz"')+
  '<div class="task-plan">'+when(o.d,false)+
  '<label>Süre<div class="task-min"><input type="number" min="1" max="1440" inputmode="numeric" name="min" placeholder="İsteğe bağlı" value="'+(o.min||'')+'"><span>dk</span></div><small class="min-preview" id="minPreview"></small></label></div>'+
  `<fieldset class="repeat-picks"><legend>Yinele</legend><label><input type="radio" name="repeat" value="" ${o.repeat?'':'checked'}>Yok</label>${Object.entries(repeatKinds).map(([k,l])=>`<label><input type="radio" name="repeat" value="${k}" ${o.repeat===k?'checked':''}>${l}</label>`).join('')}</fieldset>`,
  f=>{
   const book=oneBook(f.bookId)
   const picks=[...chosen].filter(([,marks])=>marks.size).map(([lineId,marks])=>({lineId,marks:[...marks].sort((a,b)=>a-b)}))
   const lines=picks.map(pick=>book?.outline?.find(x=>x.id===pick.lineId)).filter(Boolean)
   const min=f.min===''||f.min==null?0:+f.min
   if(min&&(!Number.isInteger(min)||min<1||min>1440))return error('Hedef süre 1 ile 1440 dakika arasında olmalı.')
   if(!book&&!String(f.name||'').trim())return error('Kaynak seç veya görev açıklaması yaz.')
   const name=String(f.name||'').trim()||(lines.length===1?lines[0].name:book?.name||'')
   const row={name,d:f.d,s:+f.s,...linkBook(f,o),lineId:lines.length===1?lines[0].id:'',lineLabel:lines.length===1?lineName(lines[0]):'',picks,min,repeat:f.repeat||'',review:!!o.review,done:!!o.done,nextId:o.nextId||'',prevId:o.prevId||''}
   put(row)
   const linked=o.done&&db.topics.find(x=>x.link===o.id)
   if(linked)Object.assign(linked,{name:row.name,s:row.s,bookId:row.bookId,src:row.src,lineId:row.lineId,lineLabel:row.lineLabel})
  },remove,remove?'Kaydet':'Görevi ekle')
 sourceWire(o)
 const form=dlg.querySelector('form'),els=form.elements,holder=$('#taskPicks'),name=els.namedItem('name')
 const previousSubmit=form.onsubmit
 form.onsubmit=e=>{
  const book=oneBook(els.bookId.value)
  if(!book&&!name.value.trim()){e.preventDefault();return error('Kaynak seç veya görev açıklaması yaz.')}
  if(book&&!name.value.trim())name.value=book.name
  previousSubmit(e)
 }
 function drawPicks(){
  const book=oneBook(els.bookId.value)
  const rows=(book?.outline||[]).filter(x=>!x.flat||x.total)
  holder.hidden=!rows.length
  if(holder.hidden){holder.innerHTML='';return}
  holder.innerHTML='<div class="task-picks"><b>Bölüm ve testler</b><small>İstersen bu görevdeki testleri seç.</small>'+rows.map(line=>{
   const marks=chosen.get(line.id)||new Set()
   if(line.single)return `<button type="button" class="single-mark ${marks.has(1)?'marked':''}" data-pick="${line.id}:1" aria-pressed="${marks.has(1)}">${esc(lineName(line))}</button>`
   const last=Math.ceil(line.total/pageSize)-1,page=Math.min(last,Math.max(0,pickPages.get(line.id)||0)),first=page*pageSize
   const nav=last?`<div class="row test-pages"><button type="button" data-pick-page="${line.id}:${page-1}" ${page===0?'disabled':''} aria-label="Önceki testler">‹</button><small>${first+1}–${Math.min(line.total,first+pageSize)} / ${line.total}</small><button type="button" data-pick-page="${line.id}:${page+1}" ${page===last?'disabled':''} aria-label="Sonraki testler">›</button></div>`:''
   return `<details class="line-card" ${marks.size?'open':''}><summary>${esc(lineName(line))}</summary>${nav}<div class="test-pills">${Array.from({length:Math.min(pageSize,line.total-first)},(_,i)=>{
    const n=first+i+1,on=marks.has(n)
    return `<button type="button" class="${on?'marked':''}" data-pick="${line.id}:${n}" aria-pressed="${on}">${n}</button>`
   }).join('')}</div></details>`
  }).join('')+'</div>'
  for(const button of holder.querySelectorAll('[data-pick-page]'))button.onclick=()=>{
   const [lineId,page]=button.dataset.pickPage.split(':')
   pickPages.set(lineId,+page)
   drawPicks()
  }
  for(const button of holder.querySelectorAll('[data-pick]'))button.onclick=()=>{
   const [lineId,num]=button.dataset.pick.split(':'),n=+num
   if(!chosen.has(lineId))chosen.set(lineId,new Set())
   const marks=chosen.get(lineId)
   if(marks.has(n))marks.delete(n);else marks.add(n)
   if(!marks.size)chosen.delete(lineId)
   const picked=[...chosen.values()].some(set=>set.size)
   name.closest('label').hidden=picked
   if(picked)name.value=''
   drawPicks()
  }
  const picked=[...chosen.values()].some(set=>set.size)
  name.closest('label').hidden=picked
 }
 els.s.addEventListener('change',()=>{chosen.clear();drawPicks()})
 els.bookId.addEventListener('change',()=>{chosen.clear();drawPicks()})
 const preview=$('#minPreview')
 const showMin=()=>{preview.textContent=els.min.value?taskTime(+els.min.value):'Süre yazmazsan listede görünmez.'}
 els.min.addEventListener('input',showMin)
 showMin()
 drawPicks()
}
function openTask(id){
 const t=db.tasks.find(x=>x.id===id)
 if(!t)return
 const rows=[['Ders',subjects[t.s]],['Kaynak',t.src||'Yok'],['Ayrıntı',taskDetail(t)||t.name||'Yok'],['Gün',fmt(t.d,{weekday:'long',day:'numeric',month:'long'})],['Süre',taskTime(t.min)||'Yok'],['Yineleme',repeatLabel(t.repeat)||'Yok'],['Durum',t.done?'Tamamlandı':'Bekliyor']]
 dlg.innerHTML=title(taskTitle(t),icon('close','close','Kapat'))+`<div class="task-sheet"><div class="task-meta">${rows.map(([k,v])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div><div class="task-actions">${btn('task:'+t.id,'Düzenle','primary')}${t.done?'':btn('move-task:'+t.id,'Başka güne taşı','soft')}${btn('toggle:'+t.id,t.done?'Geri al':'Tamamla','soft')}</div></div>`
 if(!dlg.open)dlg.showModal()
}
function moveTask(id){
 const t=db.tasks.find(x=>x.id===id)
 if(!t||t.done)return
 modal('Başka güne taşı',field('Yeni gün','d',t.d,'date','required min="2020-01-01" max="2099-12-31"'),f=>{
  if(!moveTaskTo(t.id,f.d))return error('Bu görevi o güne taşıyamadım.')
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
