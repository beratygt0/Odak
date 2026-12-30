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
const rankField=p=>`<label>Hedef sıralama<div class="rank-field"><span>İlk</span><input name="rank" inputmode="numeric" maxlength="9" autocomplete="off" placeholder="Sıralamanı gir" value="${p.rank?tr(p.rank):''}"></div></label>`
function bindRank(form){
 const {rank}=form.elements
 rank.onfocus=()=>{if(/^\d{1,3}(?:\.\d{3}){1,2}$/.test(rank.value))rank.value=rank.value.replaceAll('.','')}
 rank.onblur=()=>{if(/^\d{1,7}$/.test(rank.value.trim())&&+rank.value)rank.value=tr(+rank.value)}
}
function readRank(text){
 const raw=String(text||'').trim()
 if(raw&&!/^(?:\d{1,7}|\d{1,3}(?:\.\d{3}){1,2})$/.test(raw))throw Error('Sıralamanı tam sayı olarak gir. Binlik ayırmak için nokta kullanabilirsin.')
 const rank=raw?Number(raw.replaceAll('.','')):null
 if(raw&&(!rank||rank>9999999))throw Error('Sıralama 1 ile 9.999.999 arasında olmalı.')
 return rank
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
  ${rankField(p)}
  ${editing?obpFields(p):durationField('Günlük çalışma hedefi','goal',p.goal,{clear:'Hedefi kaldır'})}</div>`
}
function wireGoals(form){
 const {track,program,customProgram}=form.elements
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
 if(form.elements.goal)bindDuration(form,'goal')
 bindRank(form)
 if(form.elements.obp)bindObp(form)
 toggleCustom()
}
function readGoals(f){
 const rank=readRank(f.rank)
 const goal=Number(f.goal||0)
 if(!Number.isInteger(goal)||goal<0||goal>1440)throw Error('Günlük hedefin en fazla 24 saat olabilir.')
 const program=(f.program==='custom'?f.customProgram:f.program)?.trim()||''
 if(f.program==='custom'&&!program)throw Error('Bölümünü yaz veya “Henüz karar vermedim” seçeneğini seç.')
 return {lang:f.track==='DİL'&&langs.includes(+f.lang)?+f.lang:null,track:f.track||'',program,university:f.university?.trim()||'',rank,...('goal' in f?{goal:goal||null}:{}),...('obp' in f?{obp:readObp(f.obp),placed:!!f.placed}:{})}
}
function openDailyGoal(){
 modal('Günlük hedef',`<div class="goal-editor">${wheels}<button type="button" class="text" id="goalClear">Hedefi kaldır</button><input type="hidden" name="goal" value="${db.goal||0}"></div>`,f=>{
  const goal=Number(f.goal),prior=db.goal
  if(!Number.isInteger(goal)||goal<0||goal>1440)return error('Günlük hedefin en fazla 24 saat olabilir.')
  db.goal=goal||null
  rememberGoal(prior)
  return goal?'Günlük hedef kaydedildi':'Günlük hedef kaldırıldı'
 })
 const form=dlg.querySelector('form'),input=form.elements.goal,roll=bindWheels(form,minutes=>{input.value=minutes})
 $('#goalClear').onclick=()=>{input.value=0;roll.set(0)}
 roll.set(+input.value)
}
function openGoals(settings=false){
 const personal=settings?`<label>Adın veya takma adın<input name="name" value="${esc(db.name)}" required maxlength="24"></label>${themePicker()}`:''
 const settingsExtras=settings?`<section class="details"><h3>Uygulama</h3><p class="sub">Hubble’ı ana ekrana ekleyerek uygulama görünümünde açabilirsin.</p>${installGuideButton()}</section>`:''
 modal(settings?'Ayarlar':'Hedeflerim',personal+
  `<div>${settings?'<h3>Hedeflerim</h3>':''}<p class="sub">İstediğin alanları boş bırakabilir, hedeflerini dilediğin zaman değiştirebilirsin.</p></div>`+
  goalFields(db,true)+settingsExtras,f=>{
   let goals
   try{goals=readGoals(f)}catch(e){return error(e.message)}
   const previous=db.track
   if(settings)Object.assign(db,{name:f.name,theme:f.theme})
   Object.assign(db,goals)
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
