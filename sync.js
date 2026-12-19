'use strict'
const gate=$('#gate'),inside=$('#inside'),remember='odak-device',utf=new TextEncoder()
let code='',auth='',cipher,revision=0,writing=false,dirty=false,conflict=false,reading=false,deleting=false,sessionId=0
function state(t){const n=$('#cloud');if(n){n.textContent=t;n.classList.toggle('retry',t.includes('çakışması')||t.includes('Kaydedilemedi'))}}
const bytes=n=>crypto.getRandomValues(new Uint8Array(n))
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
function b64(a){let s='';for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s)}
async function derive(key){
 const digest=async tag=>new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(tag+key)))
 cipher=await crypto.subtle.importKey('raw',await digest('data:'),'AES-GCM',false,['encrypt','decrypt'])
 auth=hex(await digest('access:'))
}
async function seal(raw){const iv=bytes(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},cipher,utf.encode(raw)),out=new Uint8Array(ct.byteLength+12);out.set(iv);out.set(new Uint8Array(ct),12);return b64(out)}
async function unlock(value){const raw=Uint8Array.from(atob(value),n=>n.charCodeAt(0));return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},cipher,raw.slice(12))))}
async function api(action,content,rev=revision){
 if(content?.length>940000)throw Error('Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.')
 let r
 try{r=await fetch('/api/cloud',{method:'POST',headers:{'Content-Type':'application/json','X-Odak-Key':auth},cache:'no-store',body:JSON.stringify({action,content,revision:rev}),signal:AbortSignal.timeout(15000)})}
 catch(e){const error=new Error(e?.name==='TimeoutError'?'Bağlantı zaman aşımına uğradı. Yeniden dene.':'Odak sunucusuna bağlanılamadı. İnternet bağlantını kontrol edip yeniden dene.');error.status=0;throw error}
 if(!r.ok){
  const messages={
   400:'İstek tamamlanamadı. Bilgileri kontrol edip yeniden dene.',
   403:'Giriş bilgisi doğrulanamadı. Kodu kontrol edip yeniden dene.',
   404:'Bu giriş koduyla bir hesap bulunamadı. Kodu kontrol edip yeniden dene.',
   409:'Kayıt başka bir cihazda değişmiş. Verilerin korunuyor; güncel hesabı açıp yeniden dene.',
   413:'Hesap verisi sınırına ulaştı. Daha fazla kayıt eklenemiyor.',
   502:'Odak sunucusuna şu anda ulaşılamıyor. Daha sonra yeniden dene.',
   503:'Odak hizmetinde geçici bir sorun var. Daha sonra yeniden dene.'
  }
  const error=new Error(messages[r.status]||'İşlem tamamlanamadı. Lütfen daha sonra yeniden dene.')
  error.status=r.status;throw error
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
 }catch(e){if(e.status===404&&sid===sessionId&&!dirty&&!writing)logout();else state('Bağlantıyı denetle')}
 finally{reading=false}
}
function landing(login=false,err='',draft={}){
 if(typeof maybeShowInstallScreen==='function'&&maybeShowInstallScreen(()=>landing(login,err,draft)))return
 applyTheme("saturn");gate.hidden=false;inside.hidden=true
 gate.innerHTML=`<div class="welcome"><div class="scenery"><div class="left"><img src="/icon.svg" width="41" alt="">Odak</div></div><div class="welcomeBody">
 <h1>${login?'Tekrar hoş geldin':'Her net bir adım.'}</h1>
 <p>${login?'Özel giriş kodunla kaldığın yerden devam et.':'Odak’la YKS’ye hazırlan. Gününü planla, çalışma süreni ve netlerini takip et.'}</p>
 <form id="entry">
 ${login?'<label>Özel giriş kodu<input name="code" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Giriş kodunu yapıştır"></label>':
 `<label>Sana nasıl hitap edelim?<input name="nickname" maxlength="24" autocomplete="off" placeholder="Adın veya takma adın" value="${esc(draft.name)}" required></label>`}
 <label class="left"><input type="checkbox" name="keep" ${draft.keep===false?'':'checked'}>Bu cihazda oturumu açık tut</label>
 <span role="alert" class="red" id="problem"></span>
 <button class="primary">${login?'Giriş yap':'Devam et'}</button></form>
 <div class="entryLinks"><button class="text swap">${login?'Yeni hesap oluştur':'Giriş kodum var'}</button>
</div>
 <small>${'E-posta gerekmez. Kayıtların şifrelenerek sunucuda saklanır. Ortak cihazda oturumu açık bırakma.'}</small></div></div>`
 $('#problem').textContent=err
 $('.swap').onclick=()=>landing(!login)
 $('#entry').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target),keep=!!f.get('keep')
  if(login)return connect(String(f.get('code')).replace(/[\s-]/g,'').toLowerCase(),'',keep)
  const name=String(f.get('nickname')||'').trim()
  if(!name){$('#problem').textContent='Bir takma ad gir.';return}
  setupProfile(name,keep)
 }
}
function setupProfile(name,keep,p=seed(),err=''){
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
 $('#back').onclick=()=>landing(false,'',{name,keep})
 $('#skip').onclick=()=>connect(hex(bytes(16)),name,keep)
 form.onsubmit=e=>{
  e.preventDefault()
  try{connect(hex(bytes(16)),name,keep,readGoals(Object.fromEntries(new FormData(form))))}
  catch(e){$('#problem').textContent=e.message}
 }
 window.scrollTo(0,0)
}
async function connect(value,name,keep,goals={}){
 if(!/^[a-f0-9]{32}$/.test(value))return landing(true,'Giriş kodu 32 karakterden oluşur. Kodu kontrol edip yeniden dene.',{keep})
 gate.innerHTML='<p>Çalışma alanın açılıyor…</p>'
 try{await derive(value)
 let remote,next
 if(name){next={...seed(),...goals,name};remote=await api('save',await seal(JSON.stringify(next)),0)}
 else {remote=await api('read');next=await upgrade(await unlock(remote.content))}
 revision=remote.revision;db=next;kind=suggestedExam(db);selectedDay='';anchor='';period=0;code=value;sessionId++;conflict=false;dirty=false
 try{if(keep)localStorage.setItem(remember,value);else localStorage.removeItem(remember)}catch{$('#warn').hidden=false}
 if(name&&location.hash)history.replaceState(null,"","#bugun")
 gate.hidden=true;inside.hidden=false;render();state('Buluta kaydedildi');if(name)account(true);
 }catch(e){db=null;const msg=e.status?e.message:e.status===0?e.message:'Hesap açılamadı. Giriş kodunu ve bağlantını kontrol edip yeniden dene.';if(name)setupProfile(name,keep,{...seed(),...goals},msg);else landing(true,msg,{keep})}
}
function logout(message=''){
 let storageWarning=''
 try{localStorage.removeItem(remember)}catch{storageWarning=' Bu cihazdaki hatırlama bilgisi silinemedi; tarayıcı verilerini temizlemen gerekebilir.'}
 sessionId++;db=null;cipher=null;code=auth='';revision=0;dirty=conflict=reading=false;page='';dlg.close();dlg.innerHTML='';main.innerHTML='';$('#prefs').innerHTML='';$('#msg').textContent='';deleting=false;landing(true,message+storageWarning)
}
function account(fresh=false){
 if(!db)return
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
window.addEventListener('storage',e=>{if(e.key===remember&&e.newValue!==code&&!dirty&&!writing)location.reload()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)dirty?push():pull()})
setInterval(()=>{if(!db)return;if(conflict)state('Kayıt çakışması · İncele');if(lastDay!==now()||page==='bugun'&&(db.timer.start||Date.now()%60000<1000))tick();else if(page==='istatistik'&&db.timer.start&&!dlg.open&&Date.now()%60000<1000)render()},1000)
setInterval(()=>{if(!document.hidden)dirty?push():pull()},300000)
let remembered=''
try{remembered=localStorage.getItem(remember)}catch{}
const continueStartup=()=>remembered?connect(remembered,'',true):landing()
if(typeof maybeShowInstallScreen!=='function'||!maybeShowInstallScreen(continueStartup))continueStartup()
