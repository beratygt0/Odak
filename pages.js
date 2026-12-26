/* Behaviour of the public pages. Built together with galaxy.js for the Moon.
   Nothing here talks to a server; marks and the running time stay on the device. */
const one=selector=>document.querySelector(selector),all=(selector,root=document)=>[...root.querySelectorAll(selector)]
const pageStore={
 get(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}},
 set(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
}
const press=(buttons,chosen)=>buttons.forEach(button=>button.setAttribute('aria-pressed',button===chosen))

if(one('.net')){
 const tabs=all('[data-tab]'),forms=all('[data-paper]'),text=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:2}).replace('-','−')
 const count=()=>{
  const form=forms.find(f=>!f.hidden)
  let right=0,wrong=0,questions=0,over=false
  for(const row of all('.net-row',form)){
   const [d,y]=all('input',row).map(input=>+input.value||0),max=+row.dataset.max,bad=d+y>max
   row.classList.toggle('over',bad)
   row.querySelector('output').textContent=bad?'–':text(d-y/4)
   questions+=max;over||=bad
   if(!bad){right+=d;wrong+=y}
  }
  one('#netTotal').textContent=text(right-wrong/4)
  one('#netNote').textContent=over?'Doğru ve yanlış toplamı soru sayısını aşıyor.':right+wrong?`${right}\u00a0doğru, ${wrong}\u00a0yanlış, ${questions-right-wrong}\u00a0boş`:questions+' soru'
 }
 tabs.forEach((tab,i)=>tab.onclick=()=>{press(tabs,tab);forms.forEach((form,k)=>form.hidden=k!==i);tab.scrollIntoView({block:'nearest',inline:'center'});count()})
 for(const input of all('.net input'))input.oninput=()=>{
  input.value=input.value.replace(/\D/g,'')
  count();keep()
  if(input.value.length===2){const near=all('input',input.form);near[near.indexOf(input)+1]?.focus()}
 }
 const key='hubble.net',kept=pageStore.get(key),fields=all('.net input')
 if(Array.isArray(kept))fields.forEach((input,i)=>input.value=/^\d{1,2}$/.test(kept[i])?kept[i]:'')
 const keep=()=>pageStore.set(key,fields.map(input=>input.value))
 for(const form of forms)form.onsubmit=event=>event.preventDefault()
 one('#netClear').onclick=()=>{for(const form of forms)form.reset();count();keep();one('[data-paper]:not([hidden]) input').focus()}
 count()
}

if(one('.count')){
 const paint=()=>{
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'})
  const days=Math.round((Date.parse(one('.count').dataset.exam)-Date.parse(today))/86400000)
  if(days<0){one('#countNote').textContent='Bu yılın TYT oturumu yapıldı.';one('#countStars').innerHTML='';return}
  one('.count-number').classList.add('on')
  one('#countDays').textContent=days||'Bugün'
  one('#countUnit').textContent=days?'gün kaldı':'TYT günü'
  one('#countNote').textContent=days?`${days>13?Math.floor(days/7)+' hafta'+(days%7?' '+days%7+' gün':'')+'. ':''}Kalan her gün bir yıldız.`:'Başarılar.'
  // One star for each day left, scattered around a loose grid.
  const random=randomFrom(11),columns=Math.max(7,Math.ceil(Math.sqrt(days*3.4))),rows=Math.ceil(days/columns)
  one('#countStars').innerHTML=`<svg viewBox="0 0 ${columns*20} ${rows*20}" aria-hidden="true">${Array.from({length:days},(_,i)=>{
   const x=(i%columns+.5)*20+random()*11-5.5,y=(Math.floor(i/columns)+.5)*20+random()*11-5.5
   return `<path d="${starShape}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(.45+.75*random()**2).toFixed(2)})" opacity="${(.45+.55*random()).toFixed(2)}"${i%5?'':` class="live" style="animation-delay:-${(i*.37%3).toFixed(1)}s"`}/>`
  }).join('')}</svg>`
 }
 const range=one('#hoursRange')
 const hours=()=>{
  const days=+one('#countDays').textContent||0,daily=+range.value
  one('.hours').hidden=!days;range.style.setProperty('--at',(daily-1)/9)
  one('#hoursTotal').textContent=(days*daily).toLocaleString('tr-TR')
  one('#hoursLabel').textContent='Günde '+daily+' saat çalışırsan'
 }
 range.oninput=hours
 paint();hours()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){paint();hours()}})
}

if(one('.topics')){
 const key='hubble.topics',done=new Set(pageStore.get(key)||[])
 const label=box=>{
  const marks=all('input',box),n=marks.filter(x=>x.checked).length,out=box.querySelector('[data-count]')
  out.textContent=n?`${n} / ${marks.length}`:marks.length+' konu';out.classList.toggle('on',n>0)
 }
 const whole=()=>{
  const marks=all('.topics input'),n=marks.filter(x=>x.checked).length
  one('#topicDone').textContent=n;one('#topicBar').style.width=n/marks.length*100+'%'
 }
 for(const box of all('details')){for(const mark of all('input',box))mark.checked=done.has(mark.value);label(box)}
 whole()
 one('.topics').onchange=event=>{
  done[event.target.checked?'add':'delete'](event.target.value)
  pageStore.set(key,[...done]);label(event.target.closest('details'));whole()
 }
 const boxes=all('details');let opened=[]
 addEventListener('beforeprint',()=>{opened=boxes.filter(x=>x.open);boxes.forEach(x=>x.open=true)})
 addEventListener('afterprint',()=>boxes.forEach(x=>x.open=opened.includes(x)))
 one('#topicPrint').onclick=()=>print()
}

if(one('.watch')){
 const key='hubble.watch',modes=all('[data-minutes]'),title=document.title,saved=pageStore.get(key)
 // `past` is the time before the last start; the running part follows the clock.
 let watch=saved&&Number.isFinite(saved.past)&&Number.isFinite(saved.start)?saved:{minutes:0,past:0,start:0},beat=0,step=-1
 const spent=()=>watch.past+(watch.start?Math.max(0,Date.now()-watch.start):0),limit=()=>watch.minutes*60000
 const clock=ms=>[ms/3600000,ms/60000%60,ms/1000%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')
 const paint=()=>{
  let ms=spent()
  if(watch.start&&limit()&&ms>=limit()){watch={...watch,past:limit(),start:0};ms=limit();pageStore.set(key,watch)}
  const over=limit()>0&&ms>=limit(),shown=clock(limit()?Math.ceil((limit()-ms)/1000)*1000:ms),next=limit()?Math.floor(ms/limit()*8):stepOf(ms)
  one('#watchDigits').textContent=shown
  if(over)one('#watchNote').innerHTML='Süre bitti. <a href="/net-hesaplama">Netini hesapla</a>'
  else one('#watchNote').textContent=limit()&&ms?clock(ms)+' geçti':''
  one('#watchStart').textContent=watch.start?'Duraklat':ms?'Devam et':'Başlat'
  one('#watchStart').hidden=over;one('#watchReset').hidden=!ms||!!watch.start
  one('.watch').classList.toggle('running',!!watch.start)
  document.title=ms&&!over?shown+' · Hubble':title
  if(next!==step)one('#watchMoon').innerHTML=drawMoon(step=next)
  clearTimeout(beat)
  if(watch.start)beat=setTimeout(paint,1000-ms%1000+5)
 }
 const change=next=>{watch={...watch,...next};pageStore.set(key,watch);paint()}
 one('#watchStart').onclick=()=>change(watch.start?{past:spent(),start:0}:{start:Date.now()})
 one('#watchReset').onclick=()=>change({past:0,start:0})
 for(const mode of modes)mode.onclick=()=>{
  // Changing the length never throws away a time that is running or paused.
  if(spent()&&+mode.dataset.minutes!==watch.minutes){one('#watchNote').textContent=watch.start?'Önce süreyi duraklatıp sıfırla.':'Önce süreyi sıfırla.';return}
  press(modes,mode);change({minutes:+mode.dataset.minutes})
 }
 press(modes,modes.find(m=>+m.dataset.minutes===watch.minutes)||modes[0])
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint()})
 paint()
}
