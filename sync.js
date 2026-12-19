'use strict'
const gate=$('#gate'),inside=$('#inside'),remember='odak-device',utf=new TextEncoder()
let code='',auth='',authMode='legacy',cipher,revision=0,writing=false,dirty=false,conflict=false,reading=false,deleting=false,sessionId=0
let authView='signin',fbBooted=false
function state(t){const n=$('#cloud');if(n){n.textContent=t;n.classList.toggle('retry',t.includes('çakışması')||t.includes('Kaydedilemedi'))}}
const bytes=n=>crypto.getRandomValues(new Uint8Array(n))
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
function b64(a){let s='';for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s)}
function fromHex(h){const out=new Uint8Array(h.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(h.slice(i*2,i*2+2),16);return out}
async function derive(key){
 const digest=async tag=>new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(tag+key)))
 cipher=await crypto.subtle.importKey('raw',await digest('data:'),'AES-GCM',false,['encrypt','decrypt'])
 auth=hex(await digest('access:'))
}
async function importRawKey(keyHex){
 cipher=await crypto.subtle.importKey('raw',fromHex(keyHex),'AES-GCM',false,['encrypt','decrypt'])
}
async function seal(raw){const iv=bytes(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},cipher,utf.encode(raw)),out=new Uint8Array(ct.byteLength+12);out.set(iv);out.set(new Uint8Array(ct),12);return b64(out)}
async function unlock(value){const raw=Uint8Array.from(atob(value),n=>n.charCodeAt(0));return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},cipher,raw.slice(12))))}
async function buildHeaders(forceRefresh=false){
 const headers={'Content-Type':'application/json'}
 if(authMode==='firebase'){
  const token=await getFirebaseToken(forceRefresh)
  if(!token){const err=new Error('Oturum süresi doldu. Lütfen yeniden giriş yap.');err.status=401;throw err}
  headers.Authorization='Bearer '+token
 }else{
  headers['X-Odak-Key']=auth
 }
 return headers
}
async function api(action,content,rev=revision,retried=false){
 if(content?.length>940000)throw Error('Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.')
 let r,headers
 try{headers=await buildHeaders(retried)}
 catch(e){const err=new Error(e.message||'Oturum doğrulanamadı.');err.status=e.status||401;throw err}
 try{r=await fetch('/api/cloud',{method:'POST',headers,cache:'no-store',body:JSON.stringify({action,content,revision:rev}),signal:AbortSignal.timeout(15000)})}
 catch(e){const error=new Error(e?.name==='TimeoutError'?'Bağlantı zaman aşımına uğradı. Yeniden dene.':'Odak sunucusuna bağlanılamadı. İnternet bağlantını kontrol edip yeniden dene.');error.status=0;throw error}
 if(r.status===401&&authMode==='firebase'&&!retried)return api(action,content,rev,true)
 if(!r.ok){
  let payload={}
  try{payload=await r.json()}catch{}
  const messages={
   400:'İstek tamamlanamadı. Bilgileri kontrol edip yeniden dene.',
   401:'Oturum süresi doldu. Lütfen yeniden giriş yap.',
   403:payload.error==='email_not_verified'?'Devam etmek için e-posta adresini doğrulamalısın.':'Giriş bilgisi doğrulanamadı. Kodu kontrol edip yeniden dene.',
   404:'Bu giriş koduyla bir hesap bulunamadı. Kodu kontrol edip yeniden dene.',
   409:'Kayıt başka bir cihazda değişmiş. Verilerin korunuyor; güncel hesabı açıp yeniden dene.',
   413:'Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.',
   502:'Odak sunucusuna şu anda ulaşılamıyor. Daha sonra yeniden dene.',
   503:payload.error==='firebase_not_configured'||payload.error==='data_secret_not_configured'?'Sunucu kimlik doğrulama ayarları henüz tamamlanmamış.':'Odak hizmetinde geçici bir sorun var. Daha sonra yeniden dene.'
  }
  const error=new Error(messages[r.status]||'İşlem tamamlanamadı. Lütfen daha sonra yeniden dene.')
  error.status=r.status;error.code=payload.error||'';throw error
 }
 try{return await r.json()}catch{const error=new Error('Sunucudan beklenmeyen bir yanıt alındı. Daha sonra yeniden dene.');error.status=0;throw error}
}
function save(){if(!db||deleting)return;dirty=true;push()}
async function push(){
 if(writing||deleting||conflict||!dirty||!db)return
 writing=true;state('Kaydediliyor…')
 try{
 while(dirty){dirty=false;const content=await seal(JSON.stringify(db));const r=await api('save',content);revision=r.revision}
 state('Buluta kaydedildi')
 }catch(e){dirty=true;conflict=e.status===409||e.status===404;state(conflict?'Kayıt çakışması · İncele':'Kaydedilemedi · Tekrar dene');toast(e.message)}
 finally{writing=false;if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged()}
}
async function pull(){
 if(!db||writing||deleting||dirty||reading||dlg.open||document.hidden)return
 reading=true;const rev=revision,sid=sessionId
 try{const r=await api('read')
 if(r.revision>rev){const next=await upgrade(await unlock(r.content));if(!writing&&!dirty&&rev===revision&&sid===sessionId&&!dlg.open){if(db.track!==next.track)kind=suggestedExam(next);db=next;revision=r.revision;render();state('Güncellendi')}}
 }catch(e){if((e.status===404||e.status===401)&&sid===sessionId&&!dirty&&!writing)logout();else state('Bağlantıyı denetle')}
 finally{reading=false}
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
    (isSignup?'':'<button type="button" class="text" id="forgotBtn">Şifremi unuttum</button>')+
    '<button type="button" class="text" id="legacyBtn">Eski giriş kodum var</button>'}
 </div>
 <small>Çalışma verilerin şifrelenerek bulutta saklanır. Ortak cihazda oturumu açık bırakma.</small></div></div>`
 $('#problem').textContent=err
 $('#info').textContent=info
 for(const tab of gate.querySelectorAll('[data-view]'))tab.onclick=()=>authScreen(tab.dataset.view,'','',draft)
 if($('#backSignin'))$('#backSignin').onclick=()=>authScreen('signin')
 if($('#forgotBtn'))$('#forgotBtn').onclick=()=>authScreen('reset','','',{email:$('#entry')?.elements.email?.value||''})
 if($('#legacyBtn'))$('#legacyBtn').onclick=()=>landing(true)
 if($('#googleBtn'))$('#googleBtn').onclick=async()=>{
  const keep=$('#entry')?.elements.keep?.checked!==false
  const btn=$('#googleBtn');btn.disabled=true;$('#problem').textContent=''
  try{
   const user=await signInWithGoogle(keep)
   await openFirebaseWorkspace(user,keep)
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
   await openFirebaseWorkspace(user,keep)
  }catch(err){
   btn.disabled=false
   $('#problem').textContent=authErrorMessage(err)
  }
 }
}

function landing(login=false,err='',draft={}){
 if(typeof maybeShowInstallScreen==='function'&&maybeShowInstallScreen(()=>landing(login,err,draft)))return
 if(!login&&typeof isFirebaseConfigured==='function'&&isFirebaseConfigured())return authScreen('signin',err,'',draft)
 applyTheme('saturn');gate.hidden=false;inside.hidden=true
 gate.innerHTML=`<div class="welcome"><div class="scenery"><div class="left"><img src="/icon.svg" width="41" alt="">Odak</div></div><div class="welcomeBody">
 <h1>${login?'Eski giriş kodu':'Her net bir adım.'}</h1>
 <p>${login?'32 karakterli özel giriş kodunla hesabına eriş.':'Odak’la YKS’ye hazırlan. Gününü planla, çalışma süreni ve netlerini takip et.'}</p>
 <form id="entry">
 ${login?'<label>Özel giriş kodu<input name="code" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Giriş kodunu yapıştır"></label>':
 `<label>Sana nasıl hitap edelim?<input name="nickname" maxlength="24" autocomplete="off" placeholder="Adın veya takma adın" value="${esc(draft.name)}" required></label>`}
 <label class="left"><input type="checkbox" name="keep" ${draft.keep===false?'':'checked'}>Bu cihazda oturumu açık tut</label>
 <span role="alert" class="red" id="problem"></span>
 <button class="primary">${login?'Giriş yap':'Devam et'}</button></form>
 <div class="entryLinks">${typeof isFirebaseConfigured==='function'&&isFirebaseConfigured()
  ?'<button type="button" class="text swap">E-posta veya Google ile giriş</button>'
  :`<button type="button" class="text swap">${login?'Yeni hesap oluştur':'Giriş kodum var'}</button>`}</div>
 <small>E-posta gerekmez. Kayıtların şifrelenerek sunucuda saklanır. Ortak cihazda oturumu açık bırakma.</small></div></div>`
 $('#problem').textContent=err
 $('.swap').onclick=()=>{
  if(typeof isFirebaseConfigured==='function'&&isFirebaseConfigured())return authScreen('signin')
  landing(!login)
 }
 $('#entry').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target),keep=!!f.get('keep')
  if(login)return connect(String(f.get('code')).replace(/[\s-]/g,'').toLowerCase(),'',keep)
  const name=String(f.get('nickname')||'').trim()
  if(!name){$('#problem').textContent='Bir takma ad gir.';return}
  setupProfile(name,keep)
 }
}

function setupProfile(name,keep,p=seed(),err='',isFirebase=false){
 gate.innerHTML=`<div class="welcome setup">
 <div class="scenery row"><div class="left"><img src="/icon.svg" width="34" alt="">Odak</div>
 <button type="button" class="back" id="back">Geri dön</button></div>
 <div class="welcomeBody"><h1>YKS hedefin ne?</h1>
 <p>Hepsi isteğe bağlı. Hedeflerini daha sonra da değiştirebilirsin.</p>
 <form id="setup">${goalFields(p)}<span role="alert" class="red" id="problem"></span>
 <button class="primary">Çalışma alanımı oluştur</button>
 <button type="button" class="text" id="skip">Şimdilik geç</button></form></div></div>`
 const form=$('#setup')
 wireGoals(form)
 $('#problem').textContent=err
 $('#back').onclick=()=>isFirebase?logout():landing(false,'',{name,keep})
 $('#skip').onclick=()=>isFirebase?createFirebaseWorkspace(name,{}):connect(hex(bytes(16)),name,keep)
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   const goals=readGoals(Object.fromEntries(new FormData(form)))
   if(isFirebase)createFirebaseWorkspace(name,goals)
   else connect(hex(bytes(16)),name,keep,goals)
  }catch(ex){$('#problem').textContent=ex.message}
 }
 window.scrollTo(0,0)
}

async function createFirebaseWorkspace(name,goals={}){
 gate.innerHTML='<p class="opening">Çalışma alanın oluşturuluyor…</p>'
 try{
  const next={...seed(),...goals,name:name||'Öğrenci'}
  const remote=await api('save',await seal(JSON.stringify(next)),0)
  revision=remote.revision;db=next;kind=suggestedExam(db);selectedDay='';anchor='';period=0;sessionId++;conflict=false;dirty=false
  if(location.hash)history.replaceState(null,'','#bugun')
  gate.hidden=true;inside.hidden=false;render();state('Buluta kaydedildi')
 }catch(e){
  setupProfile(name,true,{...seed(),...goals},e.message||'Çalışma alanı oluşturulamadı.',true)
 }
}

async function openFirebaseWorkspace(user,keep=true){
 if(!user)return authScreen('signin')
 if(!user.emailVerified)return verifyScreen(user)
 authMode='firebase';code='';auth=''
 gate.hidden=false;inside.hidden=true
 gate.innerHTML='<p class="opening">Çalışma alanın açılıyor…</p>'
 try{
  const keyRes=await api('key')
  await importRawKey(keyRes.key)
  let remote
  try{remote=await api('read')}
  catch(e){
   if(e.status===404){
    const fallbackName=(user.displayName||user.email?.split('@')[0]||'Öğrenci').slice(0,24)
    return setupProfile(fallbackName,keep,seed(),'',true)
   }
   throw e
  }
  const next=await upgrade(await unlock(remote.content))
  revision=remote.revision;db=next;kind=suggestedExam(db);selectedDay='';anchor='';period=0;sessionId++;conflict=false;dirty=false
  try{localStorage.removeItem(remember)}catch{}
  gate.hidden=true;inside.hidden=false;render();state('Buluta kaydedildi')
 }catch(e){
  db=null
  if(e.code==='email_not_verified')return verifyScreen(user,e.message)
  authScreen('signin',e.message||'Hesap açılamadı. Bağlantını kontrol edip yeniden dene.')
 }
}

async function connect(value,name,keep,goals={}){
 if(!/^[a-f0-9]{32}$/.test(value))return landing(true,'Giriş kodu 32 karakterden oluşur. Kodu kontrol edip yeniden dene.',{keep})
 authMode='legacy'
 gate.innerHTML='<p class="opening">Çalışma alanın açılıyor…</p>'
 try{await derive(value)
 let remote,next
 if(name){next={...seed(),...goals,name};remote=await api('save',await seal(JSON.stringify(next)),0)}
 else {remote=await api('read');next=await upgrade(await unlock(remote.content))}
 revision=remote.revision;db=next;kind=suggestedExam(db);selectedDay='';anchor='';period=0;code=value;sessionId++;conflict=false;dirty=false
 try{if(keep)localStorage.setItem(remember,value);else localStorage.removeItem(remember)}catch{$('#warn').hidden=false}
 if(name&&location.hash)history.replaceState(null,'','#bugun')
 gate.hidden=true;inside.hidden=false;render();state('Buluta kaydedildi');if(name)account(true);
 }catch(e){db=null;const msg=e.message||'Hesap açılamadı. Giriş kodunu ve bağlantını kontrol edip yeniden dene.';if(name)setupProfile(name,keep,{...seed(),...goals},msg);else landing(true,msg,{keep})}
}

function logout(message=''){
 let storageWarning=''
 try{localStorage.removeItem(remember)}catch{storageWarning=' Bu cihazdaki hatırlama bilgisi silinemedi; tarayıcı verilerini temizlemen gerekebilir.'}
 const wasFirebase=authMode==='firebase'
 sessionId++;db=null;cipher=null;code=auth='';authMode='legacy';revision=0;dirty=conflict=reading=false;page='';dlg.close();dlg.innerHTML='';main.innerHTML='';$('#prefs').innerHTML='';$('#msg').textContent='';deleting=false
 if(wasFirebase&&typeof signOutFirebase==='function')signOutFirebase().catch(()=>{})
 if(typeof isFirebaseConfigured==='function'&&isFirebaseConfigured())authScreen('signin','',message+storageWarning)
 else landing(true,message+storageWarning)
}

function account(fresh=false){
 if(!db)return
 if(authMode==='firebase'){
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
   if(writing||dirty||deleting||reading){$('#exit').textContent='Önce bulut kaydını tamamla';return}
   if(confirm('Çıkış yapmak istiyor musun? Tekrar giriş yaparak verilerine ulaşabilirsin.'))logout('Güvenli çıkış yapıldı.')
  }
  $('#erase').onclick=async()=>{
   const problem=$('#eraseError')
   if(writing||dirty||reading||deleting){problem.textContent='Bulut eşitlemesi sürüyor. Tamamlanınca yeniden dene.';return}
   if(!confirm('Hesabın ve tüm çalışma kayıtların kalıcı olarak silinecek. Bu işlemi geri alamazsın. Devam edilsin mi?'))return
   deleting=true;$('#erase').disabled=true;problem.textContent='Hesap siliniyor…'
   try{
    if(revision>0)await api('remove')
    await deleteFirebaseUser()
    logout('Hesabın ve çalışma kayıtların silindi.')
   }catch(e){
    problem.textContent=authErrorMessage(e)||'Hesap silinemedi. Yeniden dene.'
   }finally{
    deleting=false;if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged();if($('#erase'))$('#erase').disabled=false
   }
  }
  return
 }
 const grouped=code.match(/.{4}/g).join('-')
 dlg.innerHTML=title(fresh?'Giriş kodunu sakla':'Hesabım',icon('close','close','Kapat'))+'<p>Bu kodla başka cihazlarda da giriş yapabilirsin. Kodu bilen kişi hesaba erişebilir. Kodun kaybolursa sıfırlayamayız.</p><input class="code" readonly aria-label="Özel giriş kodu" value="'+grouped+'"><button class="soft full" id="copyCode">Kodu kopyala</button><button class="primary full" id="continue">'+(fresh?'Başla':'Çalışmaya dön')+'</button>'+(fresh?'':'<button class="text full" id="exit">Çıkış yap</button><button class="red full" id="erase">Hesabı sil</button><p class="red erase-error" id="eraseError" role="status" aria-live="polite"></p>')
 if(!dlg.open)dlg.showModal()
 $('#copyCode').onclick=async e=>{try{await navigator.clipboard.writeText(grouped);e.target.textContent='Kopyalandı'}catch{$('.code').select();e.target.textContent='Seçili kodu kopyala'}}
 $('#continue').onclick=()=>dlg.close()
 if(!fresh){
 $('#exit').onclick=()=>{if(writing||dirty||deleting||reading){$('#exit').textContent='Önce bulut kaydını tamamla';return}if(confirm('Kodunu sakladın mı? Tekrar giriş için gerekli.'))logout()}
 $('#erase').onclick=async()=>{
  const problem=$('#eraseError')
  if(writing||dirty||reading||deleting){problem.textContent='Bulut eşitlemesi sürüyor. Tamamlanınca yeniden dene.';return}
  if(!confirm('Hesabın ve tüm çalışma kayıtların kalıcı olarak silinecek. Bu işlemi geri alamazsın. Devam edilsin mi?'))return
  deleting=true;$('#erase').disabled=true;problem.textContent='Hesap siliniyor…'
  try{await api('remove');logout('Hesabın ve çalışma kayıtların silindi.')}
  catch(e){problem.textContent=e.message||'Hesap silinemedi. Bağlantını kontrol edip yeniden dene.'}
  finally{deleting=false;if(typeof pwaTimerStateChanged==='function')pwaTimerStateChanged();if($('#erase'))$('#erase').disabled=false}
 }
 }
}

function cloud(){
 if(conflict){toast('Başka cihazda değişiklik var. Bu cihazdaki kayıt korunuyor; eşitleme durdu. Sayfayı yenilemek yerel değişiklikleri kaybettirebilir.');return}
 if(dirty)push();else account()
}
window.addEventListener('online',()=>dirty?push():pull())
window.addEventListener('beforeunload',e=>{if(dirty||writing){e.preventDefault();e.returnValue=true}})
window.addEventListener('storage',e=>{if(e.key===remember&&authMode==='legacy'&&e.newValue!==code&&!dirty&&!writing)location.reload()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)dirty?push():pull()})
setInterval(()=>{if(!db)return;if(conflict)state('Kayıt çakışması · İncele');if(lastDay!==now()||page==='bugun'&&(db.timer.start||Date.now()%60000<1000))tick();else if(page==='istatistik'&&db.timer.start&&!dlg.open&&Date.now()%60000<1000)render()},1000)
setInterval(()=>{if(!document.hidden)dirty?push():pull()},300000)

let remembered=''
try{remembered=localStorage.getItem(remember)}catch{}
const continueStartup=()=>{
 if(remembered)return connect(remembered,'',true)
 if(typeof isFirebaseConfigured==='function'&&isFirebaseConfigured()){
  authScreen('signin')
  if(!fbBooted){
   fbBooted=true
   observeFirebaseAuth(user=>{
    if(user&&!db&&authMode!=='legacy')openFirebaseWorkspace(user,true)
   })
  }
  return
 }
 landing()
}
if(typeof maybeShowInstallScreen!=='function'||!maybeShowInstallScreen(continueStartup))continueStartup()
