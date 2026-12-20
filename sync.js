'use strict'
const gate=$('#gate'),inside=$('#inside'),utf=new TextEncoder()
let cipher,revision=0,writing=false,dirty=false,conflict=false,reading=false,deleting=false,sessionId=0
let authView='signin',fbBooted=false
// Pending changes are encrypted with the existing account key, never stored as plaintext.
let workspaceUid='',draftPrefix='',draftKey='',draftTail=Promise.resolve(),draftVersion=0,durableVersion=-1,baseSnapshot=null,opening=null
const cloneState=value=>JSON.parse(JSON.stringify(value))
const sameState=(a,b)=>{
 const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v
 return JSON.stringify(stable(a))===JSON.stringify(stable(b))
}
const sessionCurrent=(sid,uid)=>sid===sessionId&&(!uid||currentFirebaseUser()?.uid===uid)
function pendingKeys(){
 if(!draftPrefix)return []
 return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k?.startsWith(draftPrefix))
}
function removeDraft(key){
 if(!key)return
 localStorage.removeItem(key)
}
function scheduleDraft(){
 if(!draftPrefix||!cipher||!db){durableVersion=-1;return draftTail}
 const sid=sessionId,uid=workspaceUid,key=cipher,prefix=draftPrefix,version=++draftVersion
 const record={format:1,revision,base:baseSnapshot,local:cloneState(db),savedAt:Date.now()}
 const task=draftTail.then(async()=>{
  try{
   const encrypted=await seal(JSON.stringify(record),key)
   // New immutable key first; replacing an older draft must not erase newer work in another tab.
   const next=prefix+crypto.randomUUID()
   localStorage.setItem(next,encrypted)
   if(!sessionCurrent(sid,uid))return // Still retain the old account's encrypted snapshot.
   const previous=draftKey
   draftKey=next;durableVersion=version
   try{removeDraft(previous)}catch{}
   if(dirty&&!writing)state(conflict?'Kayıt çakışması · İncele':'Cihazda saklandı · Tekrar dene')
  }catch{
   if(!sessionCurrent(sid,uid))return
   durableVersion=-1
   if(dirty)state(conflict?'Kayıt çakışması · Yerel kayıt başarısız':'Cihaza kaydedilemedi · Tekrar dene')
  }
 })
 draftTail=task.catch(()=>{})
 return draftTail
}
async function readDraft(key){
 const encrypted=localStorage.getItem(key)
 if(!encrypted)throw Error('Bekleyen kayıt başka bir sekmede tamamlanmış olabilir. Yeniden giriş yap.')
 const record=await unlock(encrypted)
 if(record?.format!==1||!Number.isSafeInteger(record.revision)||record.revision<1||
    !record.local||!record.base||!Number.isFinite(record.savedAt))throw Error('Bekleyen kayıt okunamadı.')
 return {...record,local:await upgrade(record.local),base:await upgrade(record.base)}
}
function clearDraft(){
 try{removeDraft(draftKey);draftKey='';durableVersion=-1}catch{state('Yerel kayıt temizlenemedi · İncele')}
}
// Related state is kept atomic to avoid mixing a timer, source progress and linked reviews.
const syncGroups=[
 {label:'Çalışma kayıtları ve kronometre',keys:['timer','sessions','books','tasks','topics','archive']},
 {label:'Denemeler',keys:['tests']},
 {label:'Profil ve hedefler',keys:['name','track','lang','program','university','rank','goal','goalLog','examDay']},
 {label:'Tema',keys:['theme']}
]
// Independently changed exam records can be merged by id; conflicting edits/deletions need a choice.
function mergeRows(base,local,remote){
 const index=rows=>{
  if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'))return null
  const map=new Map(rows.map(r=>[r.id,r]))
  return map.size===rows.length?map:null
 }
 const b=index(base),l=index(local),r=index(remote)
 if(!b||!l||!r)return null
 const merged=[]
 for(const id of new Set([...r.keys(),...l.keys(),...b.keys()])){
  const before=b.get(id),left=l.get(id),right=r.get(id)
  let result
  if(sameState(left,right)||sameState(right,before))result=left
  else if(sameState(left,before))result=right
  else return null
  if(result!==undefined)merged.push(result)
 }
 return merged
}
function independentSessions(b,l,r){
 // Never automatically combine divergent timers or source/review edits.
 const {sessions:bs,...other}=b,{sessions:ls,...lo}=l,{sessions:rs,...ro}=r
 if(!sameState(other,lo)||!sameState(other,ro)||other.timer?.start||other.timer?.parts?.length)return null
 const appendOnly=rows=>Array.isArray(rows)&&bs.every(x=>rows.some(y=>sameState(x,y)))
 if(!Array.isArray(bs)||!appendOnly(ls)||!appendOnly(rs))return null
 const old=new Set(bs.map(x=>x.id)),left=ls.filter(x=>!old.has(x.id)),right=rs.filter(x=>!old.has(x.id))
 // Same-day rows without reliable intervals, or overlapping intervals, need user review.
 for(const x of left)for(const y of right){
  if(x.id===y.id)continue
  if(x.d===y.d&&(!x.spans?.length||!y.spans?.length||x.spans.some(a=>y.spans.some(b=>a[0]<b[1]&&b[0]<a[1]))))return null
 }
 const sessions=mergeRows(bs,ls,rs)
 return sessions?{...other,sessions}:null
}
function mergeSnapshots(base,local,remote,choices={}){
 const known=new Set(syncGroups.flatMap(g=>g.keys))
 const rest=[...new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])].filter(k=>!known.has(k))
 const groups=[...syncGroups,{label:'Diğer ayarlar',keys:rest}],merged=cloneState(remote),conflicts=[]
 const value=(snapshot,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(snapshot,k)).map(k=>[k,snapshot[k]]))
 for(const group of groups){
  const b=value(base,group.keys),l=value(local,group.keys),r=value(remote,group.keys)
  let selected
  if(sameState(l,r)||sameState(r,b))selected=l
  else if(sameState(l,b))selected=r
  else{
   if(group.keys.length===1&&group.keys[0]==='tests'){
    const tests=mergeRows(b.tests,l.tests,r.tests)
    if(tests!==null)selected={tests}
   }else if(group.keys.includes('sessions'))selected=independentSessions(b,l,r)
   if(!selected){
    if(choices[group.label]==='local')selected=l
    else if(choices[group.label]==='remote')selected=r
    else{conflicts.push(group);continue}
   }
  }
  for(const k of group.keys){if(Object.hasOwn(selected,k))Object.defineProperty(merged,k,{value:cloneState(selected[k]),enumerable:true,writable:true,configurable:true});else delete merged[k]}
 }
 return {merged,conflicts}
}
function state(t){const n=$('#cloud');if(n){n.textContent=t;n.classList.toggle('retry',/çakışması|kaydedilemedi|Kaydedilemedi|Cihazda saklandı|İncele/.test(t))}}
const bytes=n=>crypto.getRandomValues(new Uint8Array(n))
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
function b64(a){let s='';for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s)}
function fromHex(h){const out=new Uint8Array(h.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(h.slice(i*2,i*2+2),16);return out}
async function importRawKey(keyHex,sid=sessionId,uid=workspaceUid){
 const key=await crypto.subtle.importKey('raw',fromHex(keyHex),'AES-GCM',false,['encrypt','decrypt'])
 if(sessionCurrent(sid,uid))cipher=key
}
async function seal(raw,key=cipher){const iv=bytes(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf.encode(raw)),out=new Uint8Array(ct.byteLength+12);out.set(iv);out.set(new Uint8Array(ct),12);return b64(out)}
async function unlock(value,key=cipher){const raw=Uint8Array.from(atob(value),n=>n.charCodeAt(0));return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},key,raw.slice(12))))}
async function buildHeaders(forceRefresh=false,uid=workspaceUid,sid=sessionId){
 if(!sessionCurrent(sid,uid))throw Object.assign(Error('Oturum değişti.'),{status:401})
 const token=await getFirebaseToken(forceRefresh)
 if(!sessionCurrent(sid,uid))throw Object.assign(Error('Oturum değişti.'),{status:401})
 if(!token){const err=new Error('Oturum süresi doldu. Lütfen yeniden giriş yap.');err.status=401;throw err}
 return {'Content-Type':'application/json',Authorization:'Bearer '+token}
}
async function api(action,content,rev=revision,retried=false,uid=workspaceUid,sid=sessionId){
 if(content?.length>940000)throw Error('Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.')
 let r,headers
 try{headers=await buildHeaders(retried,uid,sid)}
 catch(e){const err=new Error(e.message||'Oturum doğrulanamadı.');err.status=e.status||401;throw err}
 try{r=await fetch('/api/cloud',{method:'POST',headers,cache:'no-store',body:JSON.stringify({action,content,revision:rev}),signal:AbortSignal.timeout(15000)})}
 catch(e){const error=new Error(e?.name==='TimeoutError'?'Bağlantı zaman aşımına uğradı. Yeniden dene.':'Odak sunucusuna bağlanılamadı. İnternet bağlantını kontrol edip yeniden dene.');error.status=0;throw error}
 if(r.status===401&&!retried)return api(action,content,rev,true,uid,sid)
 if(!r.ok){
  let payload={}
  try{payload=await r.json()}catch{}
  const messages={
   400:'İstek tamamlanamadı. Bilgileri kontrol edip yeniden dene.',
   401:'Oturum süresi doldu. Lütfen yeniden giriş yap.',
   403:payload.error==='email_not_verified'?'Devam etmek için e-posta adresini doğrulamalısın.':'Giriş bilgisi doğrulanamadı. Yeniden giriş yapmayı dene.',
   404:'Hesap kaydı bulunamadı.',
   409:'Kayıt başka bir cihazda değişmiş. Bulut düğmesinden değişiklikleri incele.',
   413:'Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.',
   502:'Odak sunucusuna şu anda ulaşılamıyor. Daha sonra yeniden dene.',
   503:payload.error==='firebase_not_configured'||payload.error==='data_secret_not_configured'?'Sunucu kimlik doğrulama ayarları henüz tamamlanmamış.':'Odak hizmetinde geçici bir sorun var. Daha sonra yeniden dene.'
  }
  const error=new Error(messages[r.status]||'İşlem tamamlanamadı. Lütfen daha sonra yeniden dene.')
  error.status=r.status;error.code=payload.error||'';throw error
 }
 try{return await r.json()}catch{const error=new Error('Sunucudan beklenmeyen bir yanıt alındı. Daha sonra yeniden dene.');error.status=0;throw error}
}
function save(){
 if(!db||deleting)return
 dirty=true
 scheduleDraft()
 return push()
}
async function push(){
 if(writing||deleting||conflict||!dirty||!db)return
 writing=true;state('Kaydediliyor…')
 const sid=sessionId,uid=workspaceUid,key=cipher
 try{
  while(dirty&&sessionCurrent(sid,uid)){
   const snapshot=cloneState(db),rev=revision,version=draftVersion
   const persisted=draftTail
   await persisted
   if(!sessionCurrent(sid,uid))return
   const content=await seal(JSON.stringify(snapshot),key)
   if(!sessionCurrent(sid,uid))return
   const r=await api('save',content,rev,false,uid,sid)
   if(!sessionCurrent(sid,uid))return
   if(r.revision!==rev+1)throw Error('Bulut kaydı doğrulanamadı.')
   revision=r.revision;baseSnapshot=snapshot
   // A newer edit may have occurred while the network request was pending.
   if(version===draftVersion&&sameState(snapshot,db)){
    await draftTail
    if(!sessionCurrent(sid,uid))return
    if(version===draftVersion&&sameState(snapshot,db)){dirty=false;clearDraft();break}
   }
   scheduleDraft()
  }
  if(!dirty&&sessionCurrent(sid,uid))state('Buluta kaydedildi')
 }catch(e){
  if(!sessionCurrent(sid,uid))return
  dirty=true;conflict=e.status===409||e.status===404
  state(conflict?'Kayıt çakışması · İncele':durableVersion===draftVersion?'Cihazda saklandı · Tekrar dene':'Kaydedilemedi · Tekrar dene')
  toast(e.message)
 }finally{if(sid===sessionId){writing=false;if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()}}
}
async function pull(){
 if(!db||writing||deleting||dirty||reading||dlg.open||document.hidden)return
 reading=true;const rev=revision,sid=sessionId,uid=workspaceUid
 try{
  const r=await api('read',undefined,rev,false,uid,sid)
  if(!sessionCurrent(sid,uid))return
  if(r.revision>rev){
   const next=await upgrade(await unlock(r.content))
   if(!writing&&!dirty&&rev===revision&&sessionCurrent(sid,uid)&&!dlg.open){
    if(db.track!==next.track)kind=suggestedExam(next)
    db=next;revision=r.revision;baseSnapshot=cloneState(next);render();state('Güncellendi')
   }
  }
 }catch(e){
  if(!sessionCurrent(sid,uid))return
  if((e.status===404||e.status===401)&&!dirty&&!writing)logout()
  else state('Bağlantıyı denetle')
 }finally{if(sid===sessionId)reading=false}
}
function conflictSummary(snapshot){
 return `${snapshot.sessions?.length||0} oturum · ${snapshot.tasks?.length||0} görev · ${snapshot.books?.length||0} kaynak · ${snapshot.topics?.length||0} tekrar · ${snapshot.tests?.length||0} deneme`
}
async function resolveConflict(){
 if(!conflict||!db||reading||writing||deleting)return
 reading=true;const sid=sessionId,uid=workspaceUid
 try{
  const remote=await api('read',undefined,revision,false,uid,sid)
  if(!sessionCurrent(sid,uid))return
  const next=await upgrade(await unlock(remote.content))
  if(!sessionCurrent(sid,uid))return
  const local=cloneState(db),version=draftVersion
  const base=baseSnapshot||local
  const plan=mergeSnapshots(base,local,next)
  const apply=async choices=>{
   if(!sessionCurrent(sid,uid)||!conflict||version!==draftVersion||!sameState(local,db)){
    toast('Bu sırada yeni değişiklik yapıldı. Tekrar incele.');return
   }
   const result=mergeSnapshots(base,local,next,choices)
   if(result.conflicts.length)return
   // Keep other independent edits; user chooses only groups changed on both sides.
   const previousTrack=db.track
   db=result.merged;revision=remote.revision;baseSnapshot=cloneState(next);conflict=false;dirty=true
   if(previousTrack!==db.track)kind=suggestedExam(db)
   dlg.close();render()
   await save()
  }
  if(!plan.conflicts.length){
   reading=false
   if(sameState(plan.merged,next)){
    if(!sameState(local,db)||version!==draftVersion)return
    await draftTail
    if(!sessionCurrent(sid,uid)||version!==draftVersion||!sameState(local,db))return
    db=next;revision=remote.revision;baseSnapshot=cloneState(next);dirty=conflict=false
    clearDraft();render();state('Buluta kaydedildi')
    return
   }
   return await apply({})
  }
  dlg.innerHTML=title('Bulut kaydını birleştir',icon('close','close','Kapat'))+
   `<p>İki cihazda da değişen kayıtlar var. Ayrı alanlardaki değişiklikler birleştirilecek. Çakışan her alan için hangi sürümü koruyacağını seç.</p>
   <p class="sub">Bu cihaz: ${conflictSummary(local)}<br>Bulut: ${conflictSummary(next)}</p>
   <form id="syncChoices">${plan.conflicts.map((g,i)=>`<label>${esc(g.label)}<select name="choice${i}" required><option value="">Sürüm seç</option><option value="local">Bu cihazdaki sürüm</option><option value="remote">Buluttaki sürüm</option></select></label>`).join('')}
   <p class="red">Seçmediğin sürümün bu alanlardaki değişiklikleri kaybolabilir. Emin olmadan onaylama.</p>
   <button class="primary" type="submit">Seçimlerimi uygula</button><button type="button" class="soft" data-act="close">Şimdilik beklet</button></form>`
  if(!dlg.open)dlg.showModal()
  $('#syncChoices').onsubmit=e=>{
   e.preventDefault()
   const f=new FormData(e.target),choices=Object.fromEntries(plan.conflicts.map((g,i)=>[g.label,f.get('choice'+i)]))
   if(!confirm('Seçmediğin sürümlerdeki çakışan değişiklikler korunmayacak. Devam edilsin mi?'))return
   return apply(choices)
  }
 }catch(e){
  if(sessionCurrent(sid,uid))toast(e.status===404?'Buluttaki hesap kaydı silinmiş. Yerel bekleyen kayıt korunuyor; otomatik olarak yeniden oluşturulmayacak.':e.message)
 }finally{if(sid===sessionId)reading=false}
}
const googleIcon='<svg class="g-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.83z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"/></svg>'

function verifyScreen(user,err='',info=''){
 applyTheme('saturn');gate.hidden=false;inside.hidden=true
 gate.innerHTML=`<div class="welcome"><div class="scenery"><div class="left"><img src="/icon.svg" width="41" alt="">Odak</div></div><div class="welcomeBody">
 <h1>E-postanı doğrula</h1>
 <p><b>${esc(user.email||'')}</b> adresine bir doğrulama bağlantısı gönderdik. Devam etmeden önce gelen kutunu ve spam klasörünü kontrol et.</p>
 <span role="alert" class="red" id="problem"></span>
 <span role="status" class="ok-note" id="info"></span>
 <div class="stack-sm">
  <button type="button" class="primary full" id="recheckVerify">Doğruladım, devam et</button>
  <button type="button" class="soft full" id="resendVerify">Doğrulama bağlantısını tekrar gönder</button>
  <button type="button" class="text full" id="cancelVerify">Çıkış yap</button>
 </div></div></div>`
 $('#problem').textContent=err
 $('#info').textContent=info
 $('#recheckVerify').onclick=async()=>{
  try{
   const fresh=await reloadAuthUser()
   if(!fresh?.emailVerified)return verifyScreen(fresh||user,'E-posta adresin henüz doğrulanmamış görünüyor. Bağlantıya tıkladıktan sonra tekrar dene.')
   await openFirebaseWorkspace(fresh)
  }catch(e){verifyScreen(user,authErrorMessage(e))}
 }
 $('#resendVerify').onclick=async()=>{
  try{await resendVerificationEmail();verifyScreen(user,'','Yeni doğrulama bağlantısı gönderildi.')}
  catch(e){verifyScreen(user,authErrorMessage(e))}
 }
 $('#cancelVerify').onclick=()=>logout()
}

function authScreen(view='signin',err='',info='',draft={}){
 if(typeof maybeShowInstallScreen==='function'&&maybeShowInstallScreen(()=>authScreen(view,err,info,draft)))return
 authView=view
 applyTheme('saturn');gate.hidden=false;inside.hidden=true
 const isSignup=view==='signup',isReset=view==='reset'
 const headingText=isReset?'Şifreni sıfırla':isSignup?'Hesabını oluştur':'Tekrar hoş geldin'
 const descText=isReset?'E-posta adresini yaz, şifre sıfırlama bağlantısı gönderelim.':isSignup?'Odak’la YKS’ye hazırlan. Gününü planla, çalışma süreni ve netlerini takip et.':'Çalışma alanına kaldığın yerden devam et.'
 const tabsHtml=isReset?'':`<div class="auth-tabs" role="tablist" aria-label="Hesap işlemi">
  <button type="button" role="tab" aria-selected="${!isSignup}" class="${!isSignup?'chosen':''}" data-view="signin">Giriş yap</button>
  <button type="button" role="tab" aria-selected="${isSignup}" class="${isSignup?'chosen':''}" data-view="signup">Kayıt ol</button></div>`
 const googleHtml=isReset?'':`<button type="button" class="google-btn full" id="googleBtn">${googleIcon}<span>Google ile devam et</span></button>
  <div class="auth-sep"><span>veya e-posta ile</span></div>`
 const fieldsHtml=isReset
  ?`<label>E-posta<input name="email" type="email" required autocomplete="email" placeholder="ornek@eposta.com" value="${esc(draft.email||'')}"></label>`
  :`${isSignup?`<label>Sana nasıl hitap edelim?<input name="nickname" maxlength="24" autocomplete="name" placeholder="Adın veya takma adın" value="${esc(draft.name||'')}" required></label>`:''}
   <label>E-posta<input name="email" type="email" required autocomplete="email" placeholder="ornek@eposta.com" value="${esc(draft.email||'')}"></label>
   <label>Şifre<input name="password" type="password" required minlength="6" autocomplete="${isSignup?'new-password':'current-password'}" placeholder="${isSignup?'En az 6 karakter':'Şifren'}"></label>
   <label class="left"><input type="checkbox" name="keep" ${draft.keep===false?'':'checked'}>Bu cihazda oturumu açık tut</label>`
 const btnText=isReset?'Sıfırlama bağlantısı gönder':isSignup?'Hesap oluştur':'Giriş yap'
 gate.innerHTML=`<div class="welcome"><div class="scenery"><div class="left"><img src="/icon.svg" width="41" alt="">Odak</div></div><div class="welcomeBody">
 <h1>${headingText}</h1><p>${descText}</p>
 ${tabsHtml}${googleHtml}
 <form id="entry">${fieldsHtml}
 <span role="alert" class="red" id="problem"></span>
 <span role="status" class="ok-note" id="info"></span>
 <button class="primary" id="submitAuth">${btnText}</button></form>
 <div class="entryLinks">
  ${isReset?'<button type="button" class="text" id="backSignin">Giriş ekranına dön</button>':
    (isSignup?'':'<button type="button" class="text" id="forgotBtn">Şifremi unuttum</button>')}
 </div>
 <small>Çalışma verilerin şifrelenerek bulutta saklanır. Ortak cihazda oturumu açık bırakma.</small></div></div>`
 $('#problem').textContent=err
 $('#info').textContent=info
 for(const tab of gate.querySelectorAll('[data-view]'))tab.onclick=()=>authScreen(tab.dataset.view,'','',draft)
 if($('#backSignin'))$('#backSignin').onclick=()=>authScreen('signin')
 if($('#forgotBtn'))$('#forgotBtn').onclick=()=>authScreen('reset','','',{email:$('#entry')?.elements.email?.value||''})
 if($('#googleBtn'))$('#googleBtn').onclick=async()=>{
  const keep=$('#entry')?.elements.keep?.checked!==false
  const btn=$('#googleBtn');btn.disabled=true;$('#problem').textContent=''
  try{
   const user=await signInWithGoogle(keep)
   await openFirebaseWorkspace(user)
  }catch(e){
   btn.disabled=false
   $('#problem').textContent=authErrorMessage(e)
  }
 }
 $('#entry').onsubmit=async e=>{
  e.preventDefault()
  const f=new FormData(e.target),btn=$('#submitAuth')
  const email=String(f.get('email')||'').trim()
  const password=String(f.get('password')||'')
  const name=String(f.get('nickname')||'').trim()
  const keep=!!f.get('keep')
  btn.disabled=true;$('#problem').textContent='';$('#info').textContent=''
  try{
   if(isReset){
    await resetPassword(email)
    return authScreen('signin','','Şifre sıfırlama bağlantısı e-posta adresine gönderildi.',{email})
   }
   if(isSignup){
    if(!name){btn.disabled=false;$('#problem').textContent='Bir takma ad gir.';return}
    const user=await signUpWithEmail(name,email,password,keep)
    return verifyScreen(user,'','Doğrulama bağlantısı gönderildi.')
   }
   const user=await signInWithEmail(email,password,keep)
   if(!user.emailVerified)return verifyScreen(user)
   await openFirebaseWorkspace(user)
  }catch(err){
   btn.disabled=false
   $('#problem').textContent=authErrorMessage(err)
  }
 }
}

function setupProfile(name,p=seed(),err=''){
 gate.innerHTML=`<div class="welcome setup">
 <div class="scenery row"><div class="left"><img src="/icon.svg" width="34" alt="">Odak</div>
 <button type="button" class="back" id="back">Çıkış yap</button></div>
 <div class="welcomeBody"><h1>YKS hedefin ne?</h1>
 <p>Hepsi isteğe bağlı. Hedeflerini daha sonra da değiştirebilirsin.</p>
 <form id="setup">${goalFields(p)}<span role="alert" class="red" id="problem"></span>
 <button class="primary">Çalışma alanımı oluştur</button>
 <button type="button" class="text" id="skip">Şimdilik geç</button></form></div></div>`
 const form=$('#setup')
 wireGoals(form)
 $('#problem').textContent=err
 $('#back').onclick=()=>logout()
 $('#skip').onclick=()=>createFirebaseWorkspace(name,{})
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   createFirebaseWorkspace(name,readGoals(Object.fromEntries(new FormData(form))))
  }catch(ex){$('#problem').textContent=ex.message}
 }
 window.scrollTo(0,0)
}

async function createFirebaseWorkspace(name,goals={}){
 gate.innerHTML='<p class="opening">Çalışma alanın oluşturuluyor…</p>'
 const sid=sessionId,uid=workspaceUid
 try{
  const next={...seed(),...goals,name:name||'Öğrenci'}
  const content=await seal(JSON.stringify(next))
  if(!sessionCurrent(sid,uid))return
  const remote=await api('save',content,0,false,uid,sid)
  if(!sessionCurrent(sid,uid))return
  revision=remote.revision;db=next;baseSnapshot=cloneState(next);kind=suggestedExam(db);selectedDay='';anchor='';period=0;conflict=false;dirty=false
  if(location.hash)history.replaceState(null,'','#bugun')
  gate.hidden=true;inside.hidden=false;render();state('Buluta kaydedildi')
 }catch(e){
  if(!sessionCurrent(sid,uid))return
  if(e.status===409)return openFirebaseWorkspace(currentFirebaseUser())
  setupProfile(name,{...seed(),...goals},e.message||'Çalışma alanı oluşturulamadı.')
 }
}

function enterWorkspace(next,rev){
 revision=rev;db=next;baseSnapshot=cloneState(next);kind=suggestedExam(db);selectedDay='';anchor='';period=0
 conflict=false;dirty=false
 gate.hidden=true;inside.hidden=false;render();state('Buluta kaydedildi')
}
async function recoverWorkspace(record,key,remote,next,sid,uid){
 if(!sessionCurrent(sid,uid))return
 // If the response was lost after a successful server write, do not send the same state again.
 if(sameState(record.local,next)){
  removeDraft(key)
  enterWorkspace(next,remote.revision)
  return
 }
 baseSnapshot=record.base;revision=record.revision;db=record.local;draftKey=key;durableVersion=draftVersion
 kind=suggestedExam(db);selectedDay='';anchor='';period=0;dirty=true;conflict=remote.revision!==record.revision||!sameState(record.base,next)
 gate.hidden=true;inside.hidden=false;render()
 state(conflict?'Kayıt çakışması · İncele':'Cihazda saklandı · Tekrar dene')
 if(!conflict)await push()
}
function chooseDraft(drafts,remote,next,sid,uid){
 gate.innerHTML=`<div class="welcome"><div class="welcomeBody"><h1>Bekleyen kayıtlar</h1><p>Bu tarayıcıda birden fazla kaydedilmemiş çalışma var. Önce bir kaydı incele. Diğerleri saklanacak; daha sonra çıkış yapıp tekrar giriş yaparak inceleyebilirsin.</p>
 <div class="stack-sm">${drafts.map((d,i)=>`<button class="soft full" data-draft="${i}">${esc(new Date(d.record.savedAt).toLocaleString('tr-TR'))} · ${esc(conflictSummary(d.record.local))}</button>`).join('')}
 <button class="text full" id="draftExit">Çıkış yap</button></div></div></div>`
 for(const btn of gate.querySelectorAll('[data-draft]'))btn.onclick=()=>{
  const d=drafts[Number(btn.dataset.draft)]
  gate.innerHTML='<p class="opening">Bekleyen kayıt açılıyor…</p>'
  recoverWorkspace(d.record,d.key,remote,next,sid,uid).catch(e=>authScreen('signin',e.message))
 }
 $('#draftExit').onclick=()=>logout()
}
function openFirebaseWorkspace(user){
 if(!user)return Promise.resolve(authScreen('signin'))
 if(!user.emailVerified)return Promise.resolve(verifyScreen(user))
 if(opening?.uid===user.uid)return opening.promise
 if(db&&workspaceUid===user.uid)return Promise.resolve()
 if(db&&workspaceUid!==user.uid)logout('',false)
 const sid=++sessionId,uid=user.uid
 workspaceUid=uid;draftKey='';draftPrefix='';draftVersion=0;durableVersion=-1;baseSnapshot=null;draftTail=Promise.resolve()
 gate.hidden=false;inside.hidden=true
 gate.innerHTML='<p class="opening">Çalışma alanın açılıyor…</p>'
 const promise=(async()=>{
  try{
   const keyRes=await api('key',undefined,0,false,uid,sid)
   if(!sessionCurrent(sid,uid))return
   await importRawKey(keyRes.key,sid,uid)
   if(!sessionCurrent(sid,uid))return
   const prefix='odak.pending.v1.'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode('firebase:'+uid))))+'.'
   if(!sessionCurrent(sid,uid))return
   draftPrefix=prefix
   let keys=[]
   try{keys=pendingKeys()}catch{} // Storage unavailable: normal online access remains usable.
   let remote
   try{remote=await api('read',undefined,0,false,uid,sid)}
   catch(e){
    if(!sessionCurrent(sid,uid))return
    if(e.status===404){
     if(keys.length)throw Error('Bulut hesabı bulunamadı. Bu cihazda bekleyen şifreli kayıt var; yeni bir hesapla üzerine yazılmayacak.')
     const fallbackName=(user.displayName||user.email?.split('@')[0]||'Öğrenci').slice(0,24)
     return setupProfile(fallbackName,seed())
    }
    throw e
   }
   if(!sessionCurrent(sid,uid))return
   const next=await upgrade(await unlock(remote.content))
   if(!sessionCurrent(sid,uid))return
   if(keys.length){
    const drafts=[]
    for(const key of keys){
     if(!localStorage.getItem(key))continue
     try{drafts.push({key,record:await readDraft(key)})}
     catch{throw Error('Bekleyen şifreli kayıt okunamadı. Üzerine yazmamak için eşitleme durduruldu. Tarayıcı verilerini silmeden destek al.')}
    }
    if(!sessionCurrent(sid,uid))return
    if(drafts.length>1)return chooseDraft(drafts,remote,next,sid,uid)
    if(drafts.length===1)return await recoverWorkspace(drafts[0].record,drafts[0].key,remote,next,sid,uid)
   }
   enterWorkspace(next,remote.revision)
  }catch(e){
   if(!sessionCurrent(sid,uid))return
   db=null
   if(e.code==='email_not_verified')return verifyScreen(user,e.message)
   authScreen('signin',e.message||'Hesap açılamadı. Bağlantını kontrol edip yeniden dene.')
  }
 })()
 opening={uid,promise}
 promise.finally(()=>{if(opening?.promise===promise)opening=null})
 return promise
}

function logout(message='',signOut=true){
 sessionId++;db=null;cipher=null;revision=0;dirty=conflict=reading=writing=false;page='';dlg.close();dlg.innerHTML='';main.innerHTML='';$('#prefs').innerHTML='';$('#msg').textContent='';deleting=false
 workspaceUid='';draftPrefix='';draftKey='';baseSnapshot=null;draftVersion=0;durableVersion=-1;draftTail=Promise.resolve();opening=null
 if(signOut&&typeof signOutFirebase==='function')signOutFirebase().catch(()=>{})
 authScreen('signin','',message)
}

function account(){
 if(!db)return
 const user=typeof currentFirebaseUser==='function'?currentFirebaseUser():null
 const provider=user?.providerData?.some(p=>p.providerId==='google.com')?'Google hesabı':'E-posta hesabı'
 dlg.innerHTML=title('Hesabım',icon('close','close','Kapat'))+
  `<div class="account-meta"><b>${esc(user?.displayName||db.name)}</b><small>${esc(user?.email||'')}</small>
  <div class="left"><span class="pill">${provider}</span>${user?.emailVerified?'<span class="pill ok-pill">Doğrulandı</span>':''}</div></div>
  <button class="primary full" id="continue">Çalışmaya dön</button>
  <button class="text full" id="exit">Çıkış yap</button>
  <button class="red full" id="erase">Hesabı sil</button>
  <p class="red erase-error" id="eraseError" role="status" aria-live="polite"></p>`
 if(!dlg.open)dlg.showModal()
 $('#continue').onclick=()=>dlg.close()
 $('#exit').onclick=()=>{
  if(writing||deleting||reading||dirty&&durableVersion!==draftVersion){$('#exit').textContent='Önce kaydı güvene al';return}
  if(confirm(dirty?'Buluta ulaşmayan değişiklikler bu tarayıcıda şifreli saklanıyor. Tarayıcı verilerini silmeden aynı hesapla yeniden giriş yaparak eşitleyebilirsin. Çıkış yapılsın mı?':'Çıkış yapmak istiyor musun? Tekrar giriş yaparak verilerine ulaşabilirsin.'))logout('Güvenli çıkış yapıldı.')
 }
 $('#erase').onclick=async()=>{
  const problem=$('#eraseError')
  if(writing||dirty||reading||deleting){problem.textContent='Bulut eşitlemesi sürüyor. Tamamlanınca yeniden dene.';return}
  if(!confirm('Hesabın ve tüm çalışma kayıtların kalıcı olarak silinecek. Bu işlemi geri alamazsın. Devam edilsin mi?'))return
  deleting=true;$('#erase').disabled=true;problem.textContent='Hesap siliniyor…'
  try{
   if(revision>0)await api('remove')
   await deleteFirebaseUser()
   try{for(const key of pendingKeys())removeDraft(key)}catch{}
   logout('Hesabın ve çalışma kayıtların silindi.')
  }catch(e){
   problem.textContent=authErrorMessage(e)||'Hesap silinemedi. Yeniden dene.'
  }finally{
   deleting=false;if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged();if($('#erase'))$('#erase').disabled=false
  }
 }
}

function cloud(){
 if(conflict){
  if(durableVersion!==draftVersion)return scheduleDraft().then(resolveConflict)
  return resolveConflict()
 }
 if(dirty){scheduleDraft();return push()}else account()
}
window.addEventListener('online',()=>dirty?push():pull())
window.addEventListener('beforeunload',e=>{if(dirty&&durableVersion!==draftVersion||writing&&!draftKey){e.preventDefault();e.returnValue=true}})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)dirty?push():pull()})
setInterval(()=>{if(!db)return;if(conflict)state(durableVersion===draftVersion?'Kayıt çakışması · İncele':'Kayıt çakışması · Yerel kayıt bekliyor');if(lastDay!==now()||page==='bugun'&&(db.timer.start||Date.now()%60000<1000))tick();else if(page==='istatistik'&&db.timer.start&&!dlg.open&&Date.now()%60000<1000)render()},1000)
setInterval(()=>{if(!document.hidden)dirty?push():pull()},300000)

const continueStartup=()=>{
 authScreen('signin')
 if(!fbBooted){
  fbBooted=true
  if(typeof observeFirebaseAuth==='function'){
   observeFirebaseAuth(user=>{
    if(user&&(!db||workspaceUid!==user.uid))openFirebaseWorkspace(user)
    else if(!user&&workspaceUid)logout('',false)
   })
  }
 }
}
if(typeof maybeShowInstallScreen!=='function'||!maybeShowInstallScreen(continueStartup))continueStartup()
