'use strict'
function editTask(o,put,remove,topic=false){
 const s=o.s??19
 if(topic)return planReview(o,data=>{put(data);return 'Tekrar planı kaydedildi'},remove)
 modal(remove?'Görevi düzenle':'Yeni görev',
  subject(s)+sourcePicker(s,o)+'<div id="taskLine" hidden></div>'+
  field('Görev adı','name',o.name,'text','required placeholder="Örn. İlk iki testi çöz"')+
  '<div class="task-plan">'+when(o.d,false)+
  '<label>Hedef süre<div class="task-min"><input type="number" min="1" max="1440" required inputmode="numeric" name="min" value="'+(o.min||30)+'"><span>dk</span></div></label></div>'+
  `<label class="left repeat-switch"><input type="checkbox" name="review" ${o.review===true?'checked':''}>Bitirince tekrar planla</label>`,
  f=>{
   const book=oneBook(f.bookId),line=book?.outline?.find(x=>x.id===f.lineId)
   const row={...f,...linkBook(f,o),lineId:line?.id||'',lineLabel:line?lineName(line):'',min:+f.min,review:!!f.review,done:!!o.done}
   put(row)
   const linked=o.done&&db.topics.find(x=>x.link===o.id)
   if(linked)Object.assign(linked,{name:f.name,s:row.s,bookId:row.bookId,src:row.src,lineId:row.lineId,lineLabel:row.lineLabel})
  },remove,remove?'Kaydet':'Görevi ekle')
 sourceWire(o)
 const form=dlg.querySelector('form'),els=form.elements,holder=$('#taskLine'),name=els.namedItem('name')
 let auto=''
 function refresh(){
  const book=oneBook(els.bookId.value)
  holder.hidden=!chapters(book).size
  holder.innerHTML=topicSelect(book,book?.id===o.bookId?o.lineId:'')
  if(auto&&name.value===auto)name.value=''
  if(holder.hidden)return
  holder.querySelector('select').onchange=e=>{
   const line=book.outline.find(x=>x.id===e.target.value)
   if(!name.value.trim()||name.value===auto)name.value=auto=line?.name||''
  }
 }
 els.s.addEventListener('change',refresh)
 els.bookId.addEventListener('change',refresh)
 refresh()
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
 const timerRun=timerIdentity(db.timer),parts=capture(),ms=sum(parts.map(x=>x.ms))
 if(!ms){db.timer=zero();render();save();return toast('Oturum bitirildi')}
 render();save()
 const chosen=new Map()
 let manualSubject=db.timer.s
 const elapsed=`<div class="row saved-time"><span class="left">${ic('clock')} Çalışma süresi</span><b>${digital(ms)}</b></div>`
 function selectBook(book){
  const draft=structuredClone(chosen.get(book.id)?.picks||new Map())
  sessionProgress(book,'',draft,chooseSources,()=>{
   const old=chosen.get(book.id)
   chosen.set(book.id,{book,picks:draft,s:old?.s??book.s})
   chooseSources()
   return false
  },chosen.has(book.id))
 }
 function chooseSources(){
  const books=db.books.filter(b=>relevant(b.s)&&!chosen.has(b.id)),items=[...chosen.values()]
  const cards=items.map(({book,picks},i)=>{
   const n=sum([...picks.values()].map(p=>p.size))
   return `<div class="row picked-source"><button class="pick-book grow" type="button" data-picked="${i}">${tile(book.s)}<span class="grow">${esc(book.name)}<small>${subjects[book.s]}${n?' · '+n+' '+esc(book.outline.some(x=>x.single)?'adım':book.unit):''}</small></span>${ic('edit')}</button>
    <button type="button" class="icon" data-drop="${i}" aria-label="${esc(book.name)} seçimini kaldır">${ic('close')}</button></div>`
  }).join('')
  const more=books.map((b,i)=>`<button type="button" class="pick-book" data-pick="${i}">${tile(b.s)}<span class="grow">${esc(b.name)}<small>${subjects[b.s]} · %${Math.floor(percentOf(b))}</small></span>${ic('plus')}</button>`).join('')
  modal('Hangi kaynağı kullandın?',flowHeader(1)+elapsed+
   (cards?`<div class="picked-list"><b>Seçilen kaynaklar · ${items.length}</b>${cards}</div>`:'')+
   `<div class="more-books">${more?' <small>'+(cards?'Başka bir kaynak ekleyebilirsin.':'Bir veya birden fazla kaynak seçebilirsin.')+'</small>':cards?'':empty('Henüz bir kaynağın yok.')}
   ${books.length>5?'<input type="search" id="bookFilter" aria-label="Kaynak ara" placeholder="Kitap veya ders ara">':''}
   ${more}<small hidden id="bookEmpty">Eşleşen kaynak yok.</small><button type="button" class="text full" id="addBook">${ic('plus')}Yeni kaynak ekle</button></div>`,
   ()=>{details();return false},'',items.length?'Devam et':'Kaynak kullanmadım')
  if($('#bookFilter'))$('#bookFilter').oninput=e=>{
   const q=simpleText(e.target.value)
   let shown=0
   for(const el of dlg.querySelectorAll('[data-pick]')){
    const book=books[+el.dataset.pick]
    el.hidden=!simpleText(book.name+' '+subjects[book.s]).includes(q)
    if(!el.hidden)shown++
   }
   $('#bookEmpty').hidden=shown>0
  }
  for(const el of dlg.querySelectorAll('[data-pick]'))el.onclick=()=>selectBook(books[+el.dataset.pick])
  for(const el of dlg.querySelectorAll('[data-picked]'))el.onclick=()=>selectBook(items[+el.dataset.picked].book)
  for(const el of dlg.querySelectorAll('[data-drop]'))el.onclick=()=>{chosen.delete(items[+el.dataset.drop].book.id);chooseSources()}
  $('#addBook').onclick=()=>{
   editBook({s:19},data=>db.books.push({id:id(),...data}),'',book=>{
    save();render();selectBook(book);return false
   })
   addBack(chooseSources)
  }
 }
 function addBack(back){
  const el=document.createElement('button')
  el.className='soft';el.type='button';el.textContent='Geri';el.onclick=back
  dlg.querySelector('form').lastElementChild.prepend(el)
 }
 function details(){
  const items=[...chosen.values()],many=items.length>1
  const split=items.map(({book,s},i)=>`<div class="split-row">
   <div class="row"><div class="grow"><b>${esc(book.name)}</b>${s!==19&&book.s!==19?'<small>'+dot(s)+subjects[s]+'</small>':''}</div><b class="portion"></b></div>
   ${book.s===19?`<label>Ders<select name="course${i}">${courseOptions(s)}</select></label>`:''}
   ${many?`<input type="range" aria-label="${esc(book.name)} süre payı" min="0" max="100" step="0.1" data-split="${i}">`:''}</div>`).join('')
  let weights=items.map(()=>100/items.length)
  modal(items.length?'Oturum özeti':'Hangi dersi çalıştın?',flowHeader(2)+elapsed+
    (items.length?(many?'<small>Süreyi kaynaklara eşit böldük. Kaydırarak her birine ayırdığın süreyi değiştirebilirsin.</small>':'')+split:
    `<label>Ders<select name="subject" required><option value="" disabled ${manualSubject===19?'selected':''}>Ders seç</option>${courseOptions(manualSubject===19?null:manualSubject)}</select></label>`),
   f=>{
    for(const [i,item] of items.entries())if(item.book.s===19)item.s=+f['course'+i]
    if(!items.length)manualSubject=+f.subject
    const sources=items.map(({book,picks,s})=>({s,bookId:book.id,src:book.name,worked:recordWork(book,picks)}))
    const records=parts.map(row=>{
     const record={id:id(),...row,s:sources[0]?.s??manualSubject,timerRun}
     if(sources.length){
      const times=timeShares(row.ms,weights)
      record.sources=sources.map((source,i)=>({...source,ms:times[i]}))
     }
     return record
    })
    db.sessions.unshift(...records.reverse())
    db.timer=zero();save();render();if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()
    reviewChoice(items,records[0].d)
    return false
   },'','Oturumu kaydet')
  addBack(chooseSources)
  if(!items.length)return
  const sliders=[...dlg.querySelectorAll('[data-split]')],labels=dlg.querySelectorAll('.portion')
  function refresh(){
   const times=timeShares(ms,weights)
   labels.forEach((el,i)=>{el.textContent=digital(times[i])})
   sliders.forEach((el,i)=>{el.value=weights[i];el.setAttribute('aria-valuetext',digital(times[i]))})
  }
  sliders.forEach((el,i)=>el.oninput=()=>{
   const val=+el.value,other=sum(weights.filter((_,j)=>j!==i))
   weights=weights.map((w,j)=>i===j?val:(100-val)*(other>1e-8?w/other:1/(items.length-1)))
   refresh()
  })
  if(many){
   const reset=document.createElement('button')
   reset.type='button';reset.className='text';reset.textContent='Eşit böl'
   reset.onclick=()=>{weights=items.map(()=>100/items.length);refresh()}
   $('#error').before(reset)
  }
  refresh()
 }
 function reviewChoice(items,d){
  const summary=flowHeader(3)+`<div class="review-confirm">${ic('check')} ${digital(ms)} kaydedildi</div>`
  const saved=[]
  function question(){
   dlg.innerHTML=title(saved.length?'Başka tekrar eklemek ister misin?':'Tekrar eklemek ister misin?',icon('close','close','Kapat'))+summary+
    saved.map(t=>`<small>${esc(t.name)}${t.src?' · '+esc(t.src):''}</small>`).join('')+
    `<div class="pair mt flow-choice"><button type="button" class="soft" id="skipStep">${saved.length?'Bitir':'Hayır'}</button><button type="button" class="primary" id="yesStep">Evet, tekrar ekle</button></div>`
   dlg.scrollTop=0
   $('#skipStep').onclick=()=>{dlg.close();toast(saved.length?'Tekrar planın kaydedildi':'Oturum kaydedildi')}
   $('#yesStep').onclick=()=>{
    if(items.length<2)return compose(items[0])
    dlg.innerHTML=title('Hangi kaynaktan tekrar yapacaksın?',icon('close','close','Kapat'))+summary+items.map(({book,s},i)=>`<button type="button" class="pick-book" data-which="${i}">${tile(s)}<span class="grow">${esc(book.name)}<small>${subjects[s]}</small></span>›</button>`).join('')+'<button type="button" class="soft full mt" id="backQuestion">Geri</button>'
    for(const el of dlg.querySelectorAll('[data-which]'))el.onclick=()=>compose(items[+el.dataset.which])
    $('#backQuestion').onclick=question
   }
  }
  function compose(item){
   const line=item?.book.outline.find(x=>!x.flat&&item.picks.get(x.id)?.size&&!saved.some(t=>t.lineId===x.id))
   planReview({s:item?.s??manualSubject,d,bookId:item?.book.id,lineId:line?.id},data=>{
    db.topics.push({id:id(),...data});saved.push(data);save();render();question();return false
   },'',{header:summary,back:question})
  }
  question()
 }
 chooseSources()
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
