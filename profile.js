'use strict'
// The keys are stored in backups, so the labels can change without moving any records.
const tracks={
 SAY:{label:'Sayısal',exam:'AYT SAY',programs:[
  'Bilgisayar Mühendisliği','Biyoloji','Diş Hekimliği','Eczacılık','Elektrik-Elektronik Mühendisliği',
  'Endüstri Mühendisliği','Fizik','Fizyoterapi ve Rehabilitasyon','Hemşirelik','İnşaat Mühendisliği',
  'Kimya','Makine Mühendisliği','Matematik','Mimarlık','Tıp','Veterinerlik','Yazılım Mühendisliği']},
 EA:{label:'Eşit Ağırlık',exam:'AYT EA',programs:[
  'Ekonomi','Hukuk','İktisat','İşletme','Maliye','Psikoloji','Rehberlik ve Psikolojik Danışmanlık',
  'Sınıf Öğretmenliği','Siyaset Bilimi ve Kamu Yönetimi','Sosyoloji','Uluslararası İlişkiler',
  'Uluslararası Ticaret ve Finansman','Yönetim Bilişim Sistemleri']},
 SÖZ:{label:'Sözel',exam:'AYT SÖZ',programs:[
  'Coğrafya','Gazetecilik','Halkla İlişkiler ve Reklamcılık','İlahiyat','Okul Öncesi Öğretmenliği',
  'Özel Eğitim Öğretmenliği','Radyo, Televizyon ve Sinema','Tarih','Türk Dili ve Edebiyatı','Türkçe Öğretmenliği']},
 DİL:{label:'Dil',exam:'YDT',programs:[
  'Alman Dili ve Edebiyatı','Almanca Öğretmenliği','Arapça Mütercim ve Tercümanlık',
  'Fransız Dili ve Edebiyatı','İngiliz Dili ve Edebiyatı','İngilizce Mütercim ve Tercümanlık',
  'İngilizce Öğretmenliği','Rus Dili ve Edebiyatı']},
 TYT:{label:'Ön lisans',exam:'TYT',programs:[
  'Anestezi','Aşçılık','Bilgisayar Programcılığı','Elektrik','Fizyoterapi',
  'Grafik Tasarımı','İlk ve Acil Yardım','Mekatronik','Tıbbi Görüntüleme Teknikleri','Web Tasarımı ve Kodlama']}
}
const suggestedExam=p=>tracks[p.track]?.exam||'TYT'
function programOptions(track,value){
 const groups=track?[track]:Object.keys(tracks)
 const known=groups.some(k=>tracks[k].programs.includes(value))
 const lists=groups.map(k=>`<optgroup label="${tracks[k].label}">${tracks[k].programs.map(name=>
  `<option data-track="${k}" value="${esc(name)}" ${value===name?'selected':''}>${esc(name)}</option>`).join('')}</optgroup>`)
 return `<option value="">Henüz karar vermedim</option><option value="custom" ${value&&!known?'selected':''}>Diğer · Kendim yazacağım</option>`+lists.join('')
}
function goalFields(p,editing=false){
 const track=Object.entries(tracks).map(([key,t])=>`<option value="${key}" ${p.track===key?'selected':''}>${t.label} (${key})</option>`).join('')
 const custom=p.program&&!(p.track?[tracks[p.track]]:Object.values(tracks)).some(t=>t.programs.includes(p.program))
 return `<div class="goal-fields">
  <label>Alanım<select name="track"><option value="">Henüz karar vermedim</option>${track}</select></label>
  <label id="langChoice" ${p.track==='DİL'?'':'hidden'}>YDT dili<select name="lang"><option value="">Henüz seçmedim</option>${langs.map(s=>`<option value="${s}" ${p.lang===s?'selected':''}>${subjects[s].slice(4)}</option>`).join('')}</select></label>
  <label>Hedef bölüm<select name="program">${programOptions(p.track,p.program)}</select></label>
  <label class="custom-program" hidden>Bölüm adı<input type="text" name="customProgram" maxlength="100" value="${esc(custom?p.program:'')}" placeholder="Bölümünü yaz"></label>
  ${editing?field('Hedef üniversite','university',p.university,'text','placeholder="İsteğe bağlı"'):''}
  <label>Hedef sıralama<div class="rank-field"><span>İlk</span><input name="rank" inputmode="numeric" maxlength="9" autocomplete="off" placeholder="Sıralamanı gir" value="${p.rank?tr(p.rank):''}"></div></label>
  <fieldset><legend>Günlük çalışma hedefi</legend><div class="two">
   <label class="goal-time"><input aria-label="Günlük hedef saat" name="h" type="number" min="0" max="24" inputmode="numeric" placeholder="–" value="${p.goal?Math.floor(p.goal/60):''}"><span>saat</span></label>
   <label class="goal-time"><input aria-label="Günlük hedef dakika" name="m" type="number" min="0" max="59" inputmode="numeric" placeholder="–" value="${p.goal?p.goal%60:''}"><span>dakika</span></label>
  </div></fieldset></div>`
}
function wireGoals(form){
 const {track,program,customProgram,rank}=form.elements
 const toggleCustom=()=>{
  form.querySelector('#langChoice').hidden=track.value!=='DİL'
  const visible=program.value==='custom'
  customProgram.disabled=!visible
  customProgram.required=visible
  customProgram.parentElement.hidden=!visible
 }
 track.onchange=()=>{
  const value=program.value
  const matches=!track.value||tracks[track.value].programs.includes(value)
  program.innerHTML=programOptions(track.value,matches?value:'')
  if(value==='custom')program.value='custom'
  toggleCustom()
 }
 program.onchange=()=>{
  const selected=program.selectedOptions[0]?.dataset.track
  if(selected&&track.value!==selected){track.value=selected;track.onchange()}
  toggleCustom()
  if(!customProgram.disabled)customProgram.focus()
 }
 rank.onfocus=()=>{if(/^\d{1,3}(?:\.\d{3}){1,2}$/.test(rank.value))rank.value=rank.value.replaceAll('.','')}
 rank.onblur=()=>{if(/^\d{1,7}$/.test(rank.value.trim())&&+rank.value)rank.value=tr(+rank.value)}
 toggleCustom()
}
function readGoals(f){
 const raw=String(f.rank||'').trim()
 if(raw&&!/^(?:\d{1,7}|\d{1,3}(?:\.\d{3}){1,2})$/.test(raw))throw Error('Sıralamanı tam sayı olarak gir. Binlik ayırmak için nokta kullanabilirsin.')
 const rank=raw?Number(raw.replaceAll('.','')):null
 if(raw&&(!rank||rank>9999999))throw Error('Sıralama 1 ile 9.999.999 arasında olmalı.')
 const h=Number(f.h||0),m=Number(f.m||0),goal=h*60+m
 if(!Number.isInteger(h)||!Number.isInteger(m)||m<0||m>59||h<0||goal>1440)throw Error('Günlük hedefin en fazla 24 saat olabilir.')
 const program=(f.program==='custom'?f.customProgram:f.program)?.trim()||''
 if(f.program==='custom'&&!program)throw Error('Bölümünü yaz veya “Henüz karar vermedim” seçeneğini seç.')
 return {lang:f.track==='DİL'&&langs.includes(+f.lang)?+f.lang:null,track:f.track||'',program,university:f.university?.trim()||'',rank,goal:goal||null}
}
function goalClock(min){
 const n=Math.max(0,Math.min(1440,Number(min)||0))
 return {h:Math.floor(n/60),m:n%60}
}
function paintGoalOrb(h,m){
 const hour=$('#goalHour'),minute=$('#goalMin'),orb=$('#goalOrb')
 if(hour)hour.textContent=pad(h)
 if(minute)minute.textContent=pad(m)
 if(orb)orb.setAttribute('aria-label','Günlük hedef '+h+' saat '+m+' dakika. Değiştirmek için dokun.')
}
function bindDailyGoal(form){
 const wheels=[...form.querySelectorAll('[role=spinbutton]')]
 if(wheels.length<2)return
 const hours=form.elements.h,minutes=form.elements.m,orb=form.querySelector('#goalOrb'),picker=form.querySelector('#goalPicker')
 const values=[Math.max(0,Math.min(24,+hours.value||0)),Math.max(0,Math.min(59,+minutes.value||0))]
 function sync(){
  if(values[0]===24)values[1]=0
  hours.value=values[0];minutes.value=values[1]
  paintGoalOrb(values[0],values[1])
  for(const [i,wheel] of wheels.entries()){
   wheel.setAttribute('aria-valuenow',values[i])
   wheel.setAttribute('aria-valuetext',values[i]+(i?' dakika':' saat'))
   wheel.querySelector('.current')?.classList.remove('current')
   wheel.children[values[i]]?.classList.add('current')
  }
 }
 function select(i,n){
  values[i]=Math.max(0,Math.min(n,wheels[i].children.length-1))
  if(values[0]===24&&values[1]){
   values[1-i]=i?23:0
   align(1-i)
  }
  sync()
 }
 function align(i){
  const wheel=wheels[i]
  if(!wheel.firstElementChild)return
  wheel.scrollTop=values[i]*wheel.firstElementChild.offsetHeight
 }
 function read(i){
  const w=wheels[i]
  if(!w.offsetHeight||!w.firstElementChild)return
  const n=Math.round(w.scrollTop/w.firstElementChild.offsetHeight)
  if(values[i]!==n)select(i,n)
 }
 wheels.forEach((wheel,i)=>{
  const max=i?59:24
  wheel.innerHTML=Array.from({length:max+1},(_,n)=>'<span aria-hidden="true">'+pad(n)+'</span>').join('')
  wheel.onscroll=()=>read(i)
  wheel.onclick=e=>{
   if(e.target===wheel)return
   select(i,Number(e.target.textContent));align(i)
  }
  wheel.onkeydown=e=>{
   const n=values[i],keys={ArrowUp:n+1,ArrowDown:n-1,PageUp:n+5,PageDown:n-5,Home:0,End:max}
   if(!Object.hasOwn(keys,e.key))return
   e.preventDefault();select(i,keys[e.key]);align(i)
  }
 })
 function openPicker(){
  picker.hidden=false
  form.querySelector('#goalEditor').classList.add('picking')
  orb.setAttribute('aria-expanded','true')
  requestAnimationFrame(()=>{align(0);align(1);sync()})
 }
 orb.onclick=()=>{
  if(picker.hidden)return openPicker()
  picker.hidden=true
  form.querySelector('#goalEditor').classList.remove('picking')
  orb.setAttribute('aria-expanded','false')
 }
 form.querySelector('#goalClear').onclick=()=>{
  values[0]=0;values[1]=0;sync();align(0);align(1)
 }
 sync()
}
function openDailyGoal(){
 const {h,m}=goalClock(db.goal)
 modal('Günlük hedef',`<div class="goal-editor" id="goalEditor">
  <button type="button" class="goal-orb" id="goalOrb" aria-expanded="false" aria-controls="goalPicker" aria-label="Günlük hedef ${h} saat ${m} dakika. Değiştirmek için dokun.">
   <span class="goal-orb-face">
    <span class="goal-orb-unit"><b id="goalHour">${pad(h)}</b><small>saat</small></span>
    <span class="goal-orb-colon" aria-hidden="true">:</span>
    <span class="goal-orb-unit"><b id="goalMin">${pad(m)}</b><small>dk</small></span>
   </span>
  </button>
  <p class="sub goal-orb-hint">Süreyi değiştirmek için daireye dokun.</p>
  <div id="goalPicker" class="goal-picker" hidden>
   <div class="rollers">
    <div><div role="spinbutton" aria-label="Saat" tabindex="0" aria-valuemin="0" aria-valuemax="24"></div><b>saat</b></div>
    <div><div role="spinbutton" aria-label="Dakika" tabindex="0" aria-valuemin="0" aria-valuemax="59"></div><b>dk</b></div>
   </div>
   <button type="button" class="text" id="goalClear">Hedefi kaldır</button>
  </div>
  <input type="hidden" name="h" value="${h}">
  <input type="hidden" name="m" value="${m}">
 </div>`,f=>{
  const hours=Number(f.h||0),mins=Number(f.m||0),goal=hours*60+mins
  if(!Number.isInteger(hours)||!Number.isInteger(mins)||mins<0||mins>59||hours<0||hours>24||goal>1440)return error('Günlük hedefin en fazla 24 saat olabilir.')
  const prior=db.goal
  db.goal=goal||null
  rememberGoal(prior)
  return goal?'Günlük hedef kaydedildi':'Günlük hedef kaldırıldı'
 })
 bindDailyGoal(dlg.querySelector('form'))
}
function openGoals(settings=false){
 const personal=settings?`<label>Adın veya takma adın<input name="name" value="${esc(db.name)}" required maxlength="24"></label>${themePicker()}`:''
 const settingsExtras=settings?`<section class="details"><h3>Uygulama</h3><p class="sub">Odak’ı ana ekrana ekleyerek uygulama görünümünde açabilirsin.</p>${installGuideButton()}</section>`:''
 modal(settings?'Ayarlar':'Hedeflerim',personal+
  `<div>${settings?'<h3>Hedeflerim</h3>':''}<p class="sub">İstediğin alanları boş bırakabilir, hedeflerini dilediğin zaman değiştirebilirsin.</p></div>`+
  goalFields(db,true)+settingsExtras,f=>{
   let goals
   try{goals=readGoals(f)}catch(e){return error(e.message)}
   const previous=db.track,priorGoal=db.goal
   if(settings)Object.assign(db,{name:f.name,theme:f.theme})
   Object.assign(db,goals)
   rememberGoal(priorGoal)
   if(previous!==db.track)kind=suggestedExam(db)
   return settings?'Ayarlar kaydedildi':'Hedeflerin kaydedildi'
  })
 wireGoals(dlg.querySelector('form'))
 if(settings)dlg.querySelectorAll('[name=theme]').forEach(el=>el.onchange=()=>applyTheme(el.value))
}
// No template titles or tasks are distributed to new accounts. These fingerprints
// identify only unchanged rows from the original starter set, once, on the device.
const originalRows=[
  "c846fd6ffdd6469988d7e7be01fef3d5e034780d6175cc115c1825e292e61f9f",
  "093f6a4968140f5c149660d6bb6d8785040714868346a950556e82c66f840f39",
  "b8b1c93742252138d6208cb31392b5b6def212b5af384121276d3240539efc64",
  "ee509fa3421979224c44cb2837de1913651f68d51923cd80354b47d326eae770",
  "e83d03667fd0fd836d7fdd77ad09045b6ad82c59cdafb5533dd85e3ec29e6356",
  "17b283fd0c0c5edbc39f9b7935ac19f1da4066f5504a19388973c93c7ea42b89",
  "52ed5b16ed7a1a16e916263d39ed8628d74a3c4cc2427003f26ec08b13554e45",
  "fd068f4064b3c12a95bf5001ae434cfdb5d1b630a168da6988dff2daf1de125d"
]
async function upgrade(p){
 p=await migrateLegacy(p)
 // Keep old subject indices stable. Normalize cloud data and archived legacy records.
 const mergeGeometry=row=>{if(row.s===legacyGeometryId)row.s=geometryId}
 mergeGeometry(p.timer)
 for(const rows of [p.tasks,p.topics,p.books,p.sessions,p.archive?.books,p.archive?.tasks]){
  rows?.forEach(mergeGeometry)
 }
 for(const b of [...p.books,...(p.archive?.books||[])])normalizeBook(b)
 migrateTaskRoutines(p)
 // Backfill explicit checks from 8.8.0 once. Later manual corrections must stay put.
 for(const task of p.tasks){
  if(task.sourceApplied||!task.picks?.some(pick=>pick.checked?.length))continue
  for(const pick of task.picks)if(pick.checked?.length)applyTaskMarks(p,task,pick,pick.checked,true)
  task.sourceApplied=true
 }
 return {...p,v:3,theme:themeKey(p.theme),lang:p.lang||null,examDay:examDate,goalLog:p.goalLog||[]}
}
async function migrateLegacy(p){
 if(p.v!==1)return p
 const known=new Set(originalRows)
 const archive={books:[],tasks:[]}
 for(const group of ['books','tasks']){
  const items=p[group],keep=[]
  // A rescheduled starter is a personal edit. Use the common original date
  // when it can be distinguished, and retain ambiguous cases.
  const first=p.tasks.slice(0,4)
  const dates=[...new Set(first.map(t=>t.d))]
  const originalDate=dates.length===1?dates[0]:dates.find(d=>first.filter(t=>t.d===d).length>first.length/2)
  for(const [index,item] of items.entries()){
   const {id,d,...data}=item
   const skip=group==='tasks'&&(item.done||d!==originalDate||p.topics.some(t=>t.link===id))
   if(index<4&&!skip){
    const bytes=new TextEncoder().encode(JSON.stringify(data))
    const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
    if(known.delete(hash)){archive[group].push(item);continue}
   }
   keep.push(item)
  }
  p[group]=keep
 }
 if(p.rank===25000){archive.rank=p.rank;p.rank=null}
 if(p.goal===420){archive.goal=p.goal;p.goal=null}
 if(archive.books.length||archive.tasks.length||archive.rank||archive.goal)p.archive=archive
 return Object.assign(p,{v:2,track:'',program:'',university:''})
}
