'use strict'
const lineName=x=>x.alone?x.name:[x.chapter,x.name].filter(Boolean).join(' › ')
const topicCount=(b,key)=>sum((b.outline||[]).map(x=>x[key]))
const percentOf=b=>b.total?100*b.n/b.total:0
function outlineValid(b){
 if(b.outline==null)return true
 if(!Array.isArray(b.outline))return false
 for(const x of b.outline)if(x?.taskMarks!=null){
  if(!Array.isArray(x.marks)||!Array.isArray(x.taskMarks))return false
  const marks=new Set(x.marks)
  if(!x.taskMarks.every(n=>marks.has(n)))return false
 }
 const positive=n=>Number.isInteger(n)&&n>=0&&n<=99999
 return b.outline.every(x=>x&&typeof x.id==='string'&&/^[\da-f-]{36}$/.test(x.id)&&typeof x.chapter==='string'&&x.chapter.length<=100&&typeof x.name==='string'&&x.name.trim()&&x.name.length<=100&&positive(x.total)&&x.total>0&&positive(x.n)&&x.n<=x.total&&(!x.marks||(Array.isArray(x.marks)&&new Set(x.marks).size===x.n&&x.marks.length===x.n&&x.marks.every(n=>positive(n)&&n>0&&n<=x.total))))&&new Set(b.outline.map(x=>x.id)).size===b.outline.length&&topicCount(b,'n')<=b.n&&topicCount(b,'total')<=b.total
}
let openedParts=new Map()
function normalizeBook(b){
 const rows=b.outline||[]
 const left=b.total-topicCount(b,'total'),n=b.n-topicCount(b,'n')
 if(!rows.length||left>0||n>0){
  rows.push({id:id(),name:'Genel',chapter:'',flat:true,single:!left&&!n,total:Math.max(1,left,n),n})
 }
 b.outline=rows
 if(rows.some(x=>x.n&&!x.marks&&!x.single))b.legacyOrder=true
 recalc(b)
 return b
}
function recalc(b){
 b.total=topicCount(b,'total')
 b.n=topicCount(b,'n')
}
const finished=x=>x.n===x.total&&x.total>0
function chapters(b){
 const map=new Map()
 for(const x of b?.outline||[]){
  if(x.flat)continue
  if(!map.has(x.chapter))map.set(x.chapter,[])
  map.get(x.chapter).push(x)
 }
 return map
}
function topicSelect(book,selected=''){
 const groups=[...chapters(book)].map(([title,rows])=>{
  const items=rows.map(x=>`<option value="${x.id}" ${selected===x.id?'selected':''}>${esc(x.name)}${x.single?'':' · '+x.n+'/'+x.total+' '+esc(book.unit)}</option>`).join('')
  return title&&!rows[0].alone?`<optgroup label="${esc(title)}">${items}</optgroup>`:items
 })
 return groups.length?`<label>Kaynak konusu (isteğe bağlı)<select name="lineId"><option value="">Konu seçmeden devam et</option>${groups.join('')}</select></label>`:''
}
function availableResourceTopics(s,names,query=''){
 const occupied=new Set(names.map(simpleText))
 return topicList(s).filter(name=>!occupied.has(simpleText(name))&&topicMatches(name,query))
}
function editBook(o,put,remove,after,addLine=false){
 const flat=o.outline?.find(x=>x.flat)
 const fixed=after&&o.s!==19?`<input name="s" type="hidden" value="${o.s}"><div class="left">${tile(o.s)}${subjects[o.s]}</div>`:subject(o.s)
 modal(remove?'Kaynağı düzenle':'Yeni kaynak',field('Kaynak adı','name',o.name,'text','required placeholder="Kitap, kamp veya soru bankası"')+fixed+
  `<div class="editor-base">${unitPicker(o.unit||'test')}<label id="flatLabel"><span>Toplam</span><input type="number" min="1" max="99999" name="flatTotal" inputmode="numeric" placeholder="İsteğe bağlı" value="${flat&&!flat.single?flat.total:''}"></label></div>
  <details class="builder resource-builder" ${o.outline?.some(x=>!x.flat)||addLine?'open':''}>
  <summary><span><b>İçindekiler</b><small>İsteğe bağlı · konu ve testlerle takip et</small></span><span class="builder-summary" id="builderCount"></span></summary>
  <datalist id="topicSuggestions"></datalist><small id="buildHint"></small>
  <div class="build-actions"><button type="button" id="newDirect" class="soft">${ic('plus')}Konu ekle</button><button type="button" id="newSection" class="soft">${ic('plus')}Bölüm ekle</button></div>
  <details id="bulkTopics" class="bulk-topics" hidden><summary>Ders konularından seç</summary>
  <label>Konu ara<input id="bulkFilter" type="search" placeholder="Örn. denklemler" autocomplete="off"></label>
  <button id="bulkAll" type="button" class="text">Tümünü seç</button>
  <div id="bulkList" class="bulk-list"></div><button id="bulkAdd" type="button" class="soft full" disabled>Konu ekle</button></details>
  <label id="sameCount" class="same-count" hidden><span></span><input type="number" min="1" max="99999" inputmode="numeric" placeholder="Yok"></label>
  <div id="directTopics" class="topic-rows"></div><div id="sections"></div></details>`,f=>{
   const outline=[],names=new Set()
   function push(old,chapter,name,count,flags={}){
    const total=count||1
    const same=old&&!!old.alone===!!flags.alone
    const n=same?old.n:0,marks=same?old.marks:undefined
    if(n>total||marks?.some(i=>i>total))throw Error(name+' için yüksek numaralı işaretleri önce kaynaktan kaldır.')
    outline.push({id:same?old.id:id(),chapter,name,total,n,marks,single:!count,...flags,...(same&&old.taskMarks?{taskMarks:old.taskMarks}:{})})
   }
   try{
    for(const row of direct.children){
     const name=row.querySelector('.topic-title').value.trim()
     if(!name)return error('Konu adını yaz veya boş konuyu kaldır.')
     push(row.old,'',name,+row.querySelector('.topic-count').value)
    }
    for(const el of list.children){
     const chapter=el.querySelector('.chapter-title').value.trim()
     if(!chapter)return error('Bölüm adını yaz veya boş bölümü kaldır.')
     if(names.has(chapter))return error('Aynı bölümdeki konuları tek başlıkta topla.')
     names.add(chapter)
     const topics=el.querySelectorAll('.builder-topic')
     if(!topics.length)push(el.old,'',chapter,0,{alone:true,chapter})
     for(const row of topics){
      const name=row.querySelector('.topic-title').value.trim()
      if(!name)return error('Konu adını yaz veya boş konuyu kaldır.')
      push(row.old,chapter,name,+row.querySelector('.topic-count').value)
     }
    }
    if(f.flatTotal||!outline.length||flat?.single&&flat.n)push(flat,'','Genel',+f.flatTotal||0,{flat:true})
    else if(flat?.n)return error('Önceki ilerlemeyi korumak için bölüm dışı toplamı gir.')
   }catch(e){return error(e.message)}
   const data={name:f.name,s:+f.s,unit:f.unit,outline,legacyOrder:!!o.legacyOrder}
   recalc(data);put(data)
   if(o.id)for(const item of [...db.tasks,...db.sessions,...db.topics,...db.tests]){
    if(item.bookId===o.id)item.src=f.name
    for(const source of item.sources||[])if(source.bookId===o.id)source.src=f.name
   }
   if(after&&after(db.books.at(-1))===false)return false
   return 'Kaynak kaydedildi'
  },remove,remove?'Kaydet':'Kaynağı ekle')
 const list=$('#sections'),direct=$('#directTopics'),els=dlg.querySelector('form').elements,flatLabel=$('#flatLabel')
 const bulk=$('#bulkTopics'),bulkSearch=$('#bulkFilter'),bulkList=$('#bulkList'),bulkAdd=$('#bulkAdd'),selectedTopics=new Set()
 const same=$('#sameCount'),sameInput=same.querySelector('input'),all=$('#bulkAll')
 let lastCourse,matches=[]
 function drawBulk(){
  const names=[...dlg.querySelectorAll('.topic-title')].map(input=>input.value)
  const options=availableResourceTopics(+els.s.value,names)
  const allowed=new Set(options)
  for(const name of selectedTopics)if(!allowed.has(name))selectedTopics.delete(name)
  matches=options.filter(name=>topicMatches(name,bulkSearch.value))
  all.hidden=!matches.length
  bulk.hidden=!topicList(+els.s.value).length
  bulkList.innerHTML=matches.map(name=>`<label class="bulk-option"><input type="checkbox" value="${esc(name)}" ${selectedTopics.has(name)?'checked':''}><span>${esc(name)}</span></label>`).join('')||'<small>Eklenebilecek eşleşen konu yok.</small>'
  countBulk()
 }
 function countBulk(){
  bulkAdd.disabled=!selectedTopics.size
  bulkAdd.textContent=selectedTopics.size?selectedTopics.size+' konuyu ekle':'Konu ekle'
  all.textContent=matches.every(name=>selectedTopics.has(name))?'Seçimi kaldır':'Tümünü seç'
 }
 all.onclick=()=>{
  const every=matches.every(name=>selectedTopics.has(name))
  for(const name of matches)if(every)selectedTopics.delete(name);else selectedTopics.add(name)
  drawBulk()
 }
 bulkList.onchange=e=>{
  const input=e.target
  if(input.type!=='checkbox')return
  if(input.checked)selectedTopics.add(input.value);else selectedTopics.delete(input.value)
  countBulk()
 }
 bulkSearch.oninput=drawBulk
 bulkAdd.onclick=()=>{
  for(const name of topicList(+els.s.value))if(selectedTopics.has(name))appendTopic(direct,{name},false)
  selectedTopics.clear();bulkSearch.value='';bulk.open=false;update()
 }

 function update(){
  const count=list.children.length+direct.children.length,unit=els.unit.value
  const course=+els.s.value
  if(lastCourse!==course){
   lastCourse=course;selectedTopics.clear();bulkSearch.value=''
   $('#topicSuggestions').dataset.course=course
   $('#topicSuggestions').innerHTML=topicList(course).map(x=>`<option value="${esc(x)}"></option>`).join('')
  }
  flatLabel.hidden=!!count&&!flat?.n
  els.flatTotal.disabled=flatLabel.hidden
  flatLabel.querySelector('span').textContent=count?'Bölüm dışı toplam':'Toplam '+unit+' sayısı'
  $('#buildHint').textContent=!count?'Konu eklemezsen toplam üzerinden ilerleyebilirsin.':
   (flat?.n?'Eski ilerleme bölüm dışında korunur. ':'')+unit[0].toLocaleUpperCase('tr')+unit.slice(1)+' sayısını boş bırakırsan konuyu tek dokunuşla tamamlayabilirsin.'
  let topics=0,total=0
  for(const [i,el] of [direct,...list.children].entries()){
   if(i)el.querySelector('.section-index').textContent=i+'. Bölüm'
   el.querySelectorAll('.topic-count').forEach(input=>{
    topics++;total+=Number(input.value)
    input.previousElementSibling.textContent=unit[0].toLocaleUpperCase('tr')+unit.slice(1)+' sayısı'
   })
  }
  same.hidden=topics<2
  same.firstElementChild.textContent='Her konunun '+unit+' sayısı'
  $('#builderCount').textContent=count?[list.children.length?list.children.length+' bölüm':'',topics?topics+' konu':'',total?total+' '+unit:''].filter(Boolean).join(' · '):''
  drawBulk()
 }
 // One count for every topic. A count typed by hand stays as it is.
 sameInput.oninput=()=>{
  for(const input of dlg.querySelectorAll('.topic-count'))if(!input.value||input.dataset.same){input.value=sameInput.value;input.dataset.same='1'}
  update()
 }
 function removeRow(el,button){
  button.onclick=()=>{
   if(!button.dataset.confirm&&(el.querySelector('.builder-topic')||el.old?.n)){
    button.dataset.confirm='1';button.innerHTML=ic('check')
    const note=document.createElement('small');note.className='red'
    note.textContent='Bu satır ve ilerlemesi silinecek. Onaylamak için tekrar dokun.'
    el.append(note);return
   }
   el.remove();update()
  }
 }
 function appendTopic(el,t,focus=true){
  const row=document.createElement('div')
  row.old=t?.id?t:undefined;row.className='builder-topic'
  row.innerHTML=`<label>Konu adı<input class="topic-title" list="topicSuggestions" maxlength="100" placeholder="Örn. Üçgenler" required value="${esc(t?.name)}"></label>
  <label><span></span><input class="topic-count" type="number" inputmode="numeric" min="1" max="99999" placeholder="Yok" value="${t?.single?'':t?.total||''}"></label>
  <button type="button" class="icon" aria-label="Konuyu kaldır">${ic('close')}</button>`
  removeRow(row,row.querySelector('button'))
  const total=row.querySelector('.topic-count')
  if(!t?.id&&sameInput.value){total.value=sameInput.value;total.dataset.same='1'}
  total.addEventListener('input',()=>{delete total.dataset.same})
  const target=el===direct?direct:el.querySelector('.topic-rows')
  target.append(row)
  if(focus){update();row.querySelector('input').focus()}
 }
 function appendChapter(title='',rows=[],focus=true){
  const el=document.createElement('div')
  el.old=rows.find(x=>x.alone);el.className='builder-section'
  el.innerHTML=`<div class="row"><label class="grow"><b class="section-index"></b><input class="chapter-title" maxlength="100" placeholder="Bölüm adı" required value="${esc(title)}"></label>
   <button type="button" class="icon" aria-label="Bölümü kaldır">${ic('close')}</button></div>
   <div class="topic-rows"></div><button type="button" class="text new-topic">${ic('plus')}Bölüme konu ekle</button>`
  removeRow(el,el.querySelector('button'))
  el.querySelector('.new-topic').onclick=()=>appendTopic(el)
  list.append(el)
  for(const t of rows)if(!t.alone)appendTopic(el,t,false)
  if(focus){update();el.querySelector('input').focus()}
 }
 for(const [name,rows] of chapters(o)){
  if(!name)for(const x of rows)appendTopic(direct,x,false)
  else appendChapter(name,rows,false)
 }
 $('#newDirect').onclick=()=>appendTopic(direct)
 $('#newSection').onclick=()=>appendChapter()
 els.s.onchange=els.unit.onchange=update;list.oninput=direct.oninput=update;update()
 if(addLine==='topic')appendTopic(direct);else if(addLine)appendChapter()
}

let pulse=null
function highlight(book,delta){
 pulse={id:book.id,from:percentOf(book),delta}
}
const pageSize=24
const testPages=new Map()

function lineTests(b,x,pages=testPages){
 const unit=esc(b.unit[0].toLocaleUpperCase('tr')+b.unit.slice(1))
 const marks=new Set(marksFor(x))
 const last=Math.ceil(x.total/pageSize)-1
 const page=Math.min(last,Math.max(0,pages.get(x.id)||0))
 const first=pageSize*page
 const nav=last?`<div class="row test-pages">
 <button type="button" aria-label="Önceki testler" data-act="testPage:${b.id}:${x.id}:${page-1}" ${page===0?'disabled':''}>‹</button>
 <small>${unit} ${first+1}–${Math.min(x.total,first+pageSize)} / ${x.total}</small>
 <button type="button" aria-label="Sonraki testler" data-act="testPage:${b.id}:${x.id}:${page+1}" ${page===last?'disabled':''}>›</button></div>`:''
 return nav+`<div class="test-pills">${Array.from({length:Math.min(pageSize,x.total-first)},(_,i)=>{
  const n=first+i+1,active=marks.has(n)
  return `<button class="${active?'marked':''}" aria-pressed="${active}" title="${unit} ${n}" aria-label="${esc(x.name)} · ${unit} ${n}" data-act="testMark:${b.id}:${x.id}:${n}">${active?ic('check'):''}${n}</button>`
 }).join('')}</div>`
}
// Only task-created marks may be removed by undoing a task.
function setTaskMarks(line,marks){
 if(marks.length)line.taskMarks=marks
 else delete line.taskMarks
}
function applyTaskMarks(data,task,pick,numbers,checked){
 const book=data.books.find(b=>b.id===task.bookId)
 const line=book?.outline?.find(x=>x.id===pick.lineId)
 if(!line)return
 const marks=new Set(marksFor(line)),owned=new Set(line.taskMarks)
 const before=marks.size
 for(const n of numbers){
  if(!Number.isSafeInteger(n)||n<1||n>line.total)continue
  if(checked){
   if(!marks.has(n)){marks.add(n);owned.add(n)}
  }else if(owned.has(n)){
   const shared=data.tasks.some(t=>t.bookId===book.id&&t.picks?.some(p=>p.lineId===line.id&&p.checked?.includes(n)))
   if(!shared){marks.delete(n);owned.delete(n)}
  }
 }
 if(marks.size===before)return
 line.marks=[...marks].sort((a,b)=>a-b)
 line.n=marks.size
 setTaskMarks(line,[...owned].sort((a,b)=>a-b))
 recalc(book)
}
function marksFor(x){return x.marks||Array.from({length:x.n},(_,i)=>i+1)}
function openParts(){
 return new Map(Array.from(main.querySelectorAll('details[data-part][open]'),el=>[el.dataset.part,el.querySelector(':scope > .test-pills')?.scrollTop||0]))
}
function restoreParts(opened){
 for(const el of main.querySelectorAll('details[data-part]')){
  el.open=opened.has(el.dataset.part)
  if(!el.open)continue
  const grid=el.querySelector(':scope > .test-pills')
  if(grid)grid.scrollTop=opened.get(el.dataset.part)
 }
 pulse=null
}
function resourceAction(a,k,j,index){
 const book=oneBook(k),x=book?.outline?.find(x=>x.id===j)
 if(!book)return
 if(a==='addTopic')return edit('book',k,{addLine:'topic'})
 if(a==='addLine')return edit('book',k,{addLine:true})
 if(!x)return
 if(a==='testPage'){
  testPages.set(j,+index);render()
  main.querySelector('[data-act="testMark:'+k+':'+j+':'+(+index*pageSize+1)+'"]')?.focus({preventScroll:true})
  return
 }
 if(a==='lineTask')return edit('task','',{s:book.s,bookId:k,lineId:x.id,name:x.name})
 const n=+index
 if(!Number.isInteger(n)||n<1||n>x.total)return
 const marks=new Set(marksFor(x)),delta=marks.has(n)?-1:1
 highlight(book,delta)
 if(delta>0)marks.add(n);else marks.delete(n)
 if(x.taskMarks)setTaskMarks(x,x.taskMarks.filter(i=>i!==n))
 x.marks=[...marks];x.n=marks.size
 recalc(book);save();render()
 main.querySelector('[data-act="testMark:'+k+':'+j+':'+n+'"]')?.focus({preventScroll:true})
 if(finished(book))toast('Kaynak tamamlandı!')
 else if(delta>0&&finished(x))toast((x.alone||x.chapter&&!x.flat&&chapters(book).get(x.chapter).every(finished))?'Bölüm tamamlandı!':'Konu tamamlandı!')
}
function status(done,other){
 return done?`<span class="earned">${ic('check')}Bitti</span>`:`<span class="detail-count">${other}</span>`
}
function choices(b,x,pages){
 if(x.single)return `<button class="single-mark" data-act="testMark:${b.id}:${x.id}:1" aria-pressed="${finished(x)}" aria-label="${esc(x.name)} · tamamlandı"><span>${finished(x)?ic('check'):''}</span>${finished(x)?'Tamamlandı':'Tamamla'}</button>`
 return lineTests(b,x,pages)
}
function lineView(b,x){
 return `<details class="line-card" data-part="${x.id}">
 <summary><span class="grow">${esc(x.name)}</span>${status(finished(x),x.single?'Bekliyor':x.n+' / '+x.total+' '+esc(b.unit))}</summary>
 ${choices(b,x)}<div class="row line-tools">${plus('lineTask:'+b.id+':'+x.id,'Görev oluştur','text')}</div></details>`
}
// Finished parts step aside into one line, so the next one stands first. A part that is still open stays in place.
function tidy(items,key,done,draw,word){
 const aside=items.filter(done)
 if(aside.length<2)return items.map(draw).join('')
 return items.filter(x=>!aside.includes(x)).map(draw).join('')+`<details class="done-parts" data-part="d-${key}"><summary>${ic('check')}<span class="grow">${aside.length} ${word} bitti</span></summary>${aside.map(draw).join('')}</details>`
}
// Every chapter and topic starts closed; the student opens what they need.
function contents(b,groups){
 const flat=b.outline.find(x=>x.flat)
 const settled=x=>finished(x)&&!openedParts.has(x.id)
 const sections=tidy(groups,'s'+b.id,([name,rows])=>name&&rows.every(settled)&&!openedParts.has('c-'+rows[0].id),([name,rows])=>{
  const done=rows.filter(finished).length,alone=rows[0].alone
  const lines=()=>tidy(rows,rows[0].id,settled,x=>lineView(b,x),'konu')
  if(!name)return lines()
  return `<details data-part="c-${rows[0].id}" class="read-section">
  <summary><span class="chapter-no">${groups.findIndex(([key])=>key===name)+1-(groups[0][0]?0:1)}</span><b class="grow">${esc(name)}</b>${status(done===rows.length,alone?'Bekliyor':done+'/'+rows.length+' konu')}</summary>
  ${alone?choices(b,rows[0]):lines()}</details>`
 },'bölüm')
 return `<div class="reader">${b.legacyOrder?'<small>Numarası kayıtlı olmayan eski ilerlemeler ilk sıralardan başlar. İşaretleri değiştirebilirsin.</small>':''}${sections}
 ${flat?`<div class="read-flat">${groups.length?'<b>Bölüm dışı</b>':''}${choices(b,flat)}</div>`:''}
 <div class="build-actions">${plus('addTopic:'+b.id,'Konu ekle','text')}${plus('addLine:'+b.id,'Bölüm ekle','text')}</div></div>`
}
function bookCard(b,index){
 const time=sum(db.sessions.map(r=>r.sources?(r.sources.find(a=>a.bookId===b.id)?.ms||0):r.bookId===b.id?r.ms:0))
 const fx=pulse?.id===b.id?pulse:null,pct=Math.floor(percentOf(b)),groups=[...chapters(b)]
 const sections=groups.filter(([name])=>name),direct=groups.find(([name])=>!name)?.[1]||[]
 const progress=[sections.length?sections.filter(([,rows])=>rows.every(finished)).length+'/'+sections.length+' bölüm':'',direct.length?direct.filter(finished).length+'/'+direct.length+' konu':''].filter(Boolean).join(' · ')
 const unit=b.outline.some(x=>x.single)?'adım':b.unit
 return `<section class="card book-card ${finished(b)?'complete':''} ${fx?'progressed':''}" style="--book-order:${index};--c:${colors[b.s]};--from:${fx?.from||0}%">
 ${icon('book:'+b.id,'edit','Kaynağı düzenle · '+b.name)}
 <details class="book-open" data-part="${b.id}">
 <summary><span class="row book-info">${tile(b.s)}<span class="grow"><b>${esc(b.name)}</b><small>${subjects[b.s]}${time?' · '+duration(time):''}</small></span></span>
 <span class="meter-row row"><b>%${pct}${finished(b)?'<strong> Tamamlandı</strong>':''}</b><span>${tr(b.n)} / ${tr(b.total)} ${esc(unit)}</span></span>
 <span class="meter" role="progressbar" aria-label="${esc(b.name)}" aria-valuenow="${pct}"><i style="width:${percentOf(b)}%"></i></span>
 <span class="row book-bottom"><small>${groups.length?progress:finished(b)?'Tümü tamamlandı':'İlerlemeyi işaretle'}</small><span class="open-note">İçindekiler</span></span></summary>
 ${contents(b,groups)}</details></section>`
}

function bookColumns(books){
 const columns=[[],[]]
 books.forEach((book,index)=>columns[index%2].push(bookCard(book,index)))
 return columns.map(cards=>'<div class="book-column">'+cards.join('')+'</div>').join('')
}
function resources(){
 const books=db.books.filter(b=>relevant(b.s)),old=db.books.filter(b=>!relevant(b.s))
 return heading('Kaynaklar','',books.length?plus('book','Kaynak ekle'):'')+
  (books.length?libraryTools(books)+'<div class="two library">'+bookColumns(books)+'</div>':'<section class="card no-books"><span class="tile">'+ic('kaynaklar')+'</span><h2>İlk kaynağını ekle</h2><p class="sub">Kitap, kamp veya soru bankası ekleyerek ilerlemeni takip et.</p>'+plus('book','Kaynak ekle')+'</section>')+
  (old.length?'<details class="mt" data-part="archived"><summary>Diğer derslerdeki kaynaklar ('+old.length+')</summary><div class="two mt library">'+bookColumns(old)+'</div></details>':'')
}

// Search is a view over the current cards. Never filter or reorder the stored books.
function libraryTools(books){
 const ids=[...new Set(books.map(b=>b.s))].sort((a,b)=>a-b)
 return `<div class="library-tools">
 <input id="bookQuery" type="search" maxlength="100" aria-label="Kaynak, ders veya konu ara" placeholder="Kaynak, ders veya konu ara">
 <button id="bookFilter" type="button" class="soft" aria-expanded="false" aria-controls="bookOptions">Filtre</button>
 <div id="bookOptions" hidden><select id="bookSubject" aria-label="Ders"><option value="">Tüm dersler</option>${ids.map(s=>'<option value="'+s+'">'+esc(subjects[s])+'</option>').join('')}</select>
 <select id="bookState" aria-label="İlerleme"><option value="">Tümü</option><option value="new">Başlanmadı</option><option value="active">Devam ediyor</option><option value="done">Tamamlandı</option></select></div>
 </div><div id="bookHits" hidden></div>`
}
function libraryHits(books,query,course,state){
 const words=simpleText(query).split(' ').filter(Boolean),hits=[]
 const matches=text=>words.every(w=>text.includes(w))
 for(const b of books){
  if(course!==''&&b.s!==+course||state&&state!==(finished(b)?'done':b.n?'active':'new'))continue
  const base=simpleText(subjects[b.s]+' '+b.name)
  if(matches(base)){hits.push({b});continue}
  for(const x of b.outline||[]){
   if(!x.flat&&matches(base+' '+simpleText(x.chapter+' '+x.name)))hits.push({b,x})
  }
 }
 return hits
}
function bindLibrary(previous){
 const query=$('#bookQuery'),course=$('#bookSubject'),state=$('#bookState'),out=$('#bookHits')
 if(!query||query.type!=='search')return
 const grid=main.querySelector('.library'),books=db.books.filter(b=>relevant(b.s))
 const toggle=$('#bookFilter'),options=$('#bookOptions')
 function expand(open){
  options.hidden=!open
  toggle.setAttribute('aria-expanded',String(open))
 }
 toggle.onclick=()=>expand(options.hidden)
 const fields=[query,course,state]
 if(previous)fields.forEach((el,i)=>{el.value=previous[i];if(el.selectedIndex===-1)el.selectedIndex=0})
 expand(!!(course.value||state.value))
 function draw(){
  const count=Number(!!course.value)+Number(!!state.value)
  toggle.textContent=count?'Filtre · '+count:'Filtre'
  const filtering=!!(query.value.trim()||course.value||state.value)
  grid.hidden=filtering;out.hidden=!filtering
  if(!filtering){out.replaceChildren();return}
  const hits=libraryHits(books,query.value,course.value,state.value)
  out.innerHTML='<div class="row"><small role="status">'+(hits.length?hits.length+' sonuç':'Sonuç bulunamadı')+'</small><button class="text" type="button">Temizle</button></div><div class="hit-list"></div>'
  out.querySelector('button').onclick=()=>{fields.forEach(el=>el.value='');expand(false);draw();query.focus()}
  const list=out.lastElementChild
  let shown=0
  function more(){
   const start=shown
   for(const {b,x} of hits.slice(start,start+24)){
    const button=document.createElement('button'),item=x||b
    button.className='book-hit soft';button.type='button'
    button.innerHTML='<span class="grow"><b>'+esc(b.name)+'</b><small>'+esc([subjects[b.s],x&&lineName(x)].filter(Boolean).join(' · '))+'</small></span><span>'+item.n+' / '+item.total+'</span>'
    button.onclick=()=>{
     const card=grid.querySelector('[data-part="'+b.id+'"]')
     const target=x?(card.querySelector('[data-part="'+x.id+'"]')||card.querySelector('[data-part="c-'+x.id+'"]')||card):card
     fields.forEach(el=>el.value='');expand(false);draw()
     for(let node=target;node&&node!==grid;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true
     target.querySelector('summary').focus({preventScroll:true})
     target.scrollIntoView({block:'center'})
    }
    list.append(button);shown++
   }
   if(shown<hits.length){
    const next=document.createElement('button')
    next.type='button';next.className='text';next.textContent='Daha fazla'
    next.onclick=()=>{next.remove();more()};list.append(next)
   }
   if(start)list.children[start].focus()
  }
  more()
 }
 query.oninput=course.onchange=state.onchange=draw
 draw()
}
