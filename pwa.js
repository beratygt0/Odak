'use strict'

const installDismissedKey='odak-install-dismissed'
let dismissedInMemory=false
let installPrompt=null,installContinue=()=>{},workerRegistration=null,waitingWorker=null,reloadReady=false,reloadStarted=false
const isStandalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
const isMobileInstallTarget=()=>/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
const installDismissed=()=>{try{return dismissedInMemory||sessionStorage.getItem(installDismissedKey)==='1'}catch{return dismissedInMemory}}
function rememberInstallDismissal(){dismissedInMemory=true;try{sessionStorage.setItem(installDismissedKey,'1')}catch{}}
function installGuideMarkup(){
 return `<div class="pwa-guide">
  <svg viewBox="0 0 280 172" role="img" aria-labelledby="shareTitle shareDesc">
   <title id="shareTitle">Ana ekrana ekleme adımları</title>
   <desc id="shareDesc">Safari paylaşım düğmesinden ana ekrana ekleme seçeneğine ulaşma çizimi.</desc>
   <rect x="64" y="7" width="152" height="158" rx="24" fill="#242332" stroke="#756a99" stroke-width="2"/>
   <rect x="78" y="24" width="124" height="122" rx="13" fill="#14141d"/>
   <circle cx="140" cy="82" r="27" fill="#b6a1ff"/><ellipse cx="140" cy="82" rx="42" ry="13" fill="none" stroke="#151422" stroke-width="8" transform="rotate(-34 140 82)"/><ellipse cx="140" cy="82" rx="42" ry="13" fill="none" stroke="#b6a1ff" stroke-width="4" transform="rotate(-34 140 82)"/>
   <rect x="88" y="118" width="104" height="19" rx="7" fill="#302b45"/>
   <path d="M140 130v-16m-7 6 7-7 7 7m-17 10h20" fill="none" stroke="#ded5ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="M218 33h34v42h-34z" fill="#302b45" stroke="#8274ac" stroke-width="2"/>
   <path d="M235 65V44m-7 7 7-7 7 7" fill="none" stroke="#bba6ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="m215 91 18 18 31-31" fill="none" stroke="#bba6ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
  <h2>iPhone veya iPad</h2>
  <ol class="install-steps">
   <li><span class="install-step-number">1</span><span>Safari’de <b>Paylaş</b> düğmesine dokun.</span></li>
   <li><span class="install-step-number">2</span><span>Menüde <b>Ana Ekrana Ekle</b> seçeneğini bul.</span></li>
   <li><span class="install-step-number">3</span><span><b>Ekle</b>’ye dokun; Odak ana ekranında görünsün.</span></li>
  </ol>
  <p class="install-note">Giriş kodun Safari ile otomatik paylaşılmayabilir. Kurulumdan sonra aynı kodla hesabına giriş yapabilirsin.</p>
 </div>
 <div class="pwa-guide">
  <h2>Android</h2>
  <ol class="install-steps">
   <li><span class="install-step-number">1</span><span>Desteklenen tarayıcıda Odak sayfasını aç.</span></li>
   <li><span class="install-step-number">2</span><span>Yükleme düğmesi görünüyorsa dokun; görünmüyorsa tarayıcı menüsündeki <b>Uygulamayı yükle</b> seçeneğini kullan.</span></li>
  </ol>
 </div>`
}
function renderInstallScreen(){
 const gate=document.querySelector('#gate')
 gate.hidden=false
 gate.innerHTML=`<section class="install-screen" aria-labelledby="installTitle">
  <div class="install-brand"><img src="/odak-pwa.svg" alt=""><span>Odak · YKS Takip</span></div>
  <h1 id="installTitle">Odak hep yanında.</h1>
  <p>Çalışma planın ve kronometren, ana ekranında uygulama gibi açılsın.</p>
  ${installGuideMarkup()}
  <button id="installAction" class="primary" type="button" ${installPrompt?'':'hidden'}>Ana ekrana yükle</button>
  <p id="installUnavailable" class="install-note" ${installPrompt?'hidden':''}>Yükleme bu tarayıcıda menü üzerinden yapılabilir.</p>
  <button id="continueBrowser" class="text" type="button">Şimdilik tarayıcıdan devam et</button>
 </section>`
 const continueButton=gate.querySelector('#continueBrowser')
 continueButton.onclick=()=>{rememberInstallDismissal();installContinue()}
 const installButton=gate.querySelector('#installAction')
 installButton.onclick=async()=>{
  if(!installPrompt)return
  const prompt=installPrompt
  installPrompt=null
  await prompt.prompt()
  const choice=await prompt.userChoice
  if(choice.outcome==='accepted'){rememberInstallDismissal();installContinue()}
  else renderInstallScreen()
 }
}
function maybeShowInstallScreen(continueAction){
 if(typeof navigator==='undefined'||isStandalone()||!isMobileInstallTarget()||installDismissed())return false
 installContinue=continueAction
 renderInstallScreen()
 return true
}
function openInstallGuide(){
 dlg.innerHTML=title('Ana ekrana ekle',icon('close','close','Kapat'))+installGuideMarkup()+
  '<button type="button" class="soft full" data-act="close">Kapat</button>'
 if(!dlg.open)dlg.showModal()
}
function installGuideButton(){
 return btn('pwa-guide','Ana ekrana ekleme rehberi','soft')
}
function studySessionActive(){
 try{return (typeof active==='function'&&(typeof db==='undefined'||db)&&active())||(typeof dirty!=='undefined'&&dirty)||(typeof writing!=='undefined'&&writing)||(typeof deleting!=='undefined'&&deleting)||(typeof reading!=='undefined'&&reading)}catch{return false}
}
function renderUpdateNotice(){
 const node=document.querySelector('#pwa-update')
 if(!node||(!waitingWorker&&!reloadReady)){node?.setAttribute('hidden','');return}
 node.removeAttribute('hidden')
 node.setAttribute('aria-busy',String(studySessionActive()))
 node.innerHTML=reloadReady
  ?'<p>Odak güncellendi. Değişiklikleri görmek için uygulamayı yeniden aç.</p><button id="reloadOdak" class="primary" type="button">Odak’ı yenile</button>'
  :`<p>${studySessionActive()?'Yeni sürüm hazır. Çalışma oturumun bitince güvenle yenileyebilirsin.':'Odak için yeni bir sürüm hazır.'}</p><button id="updateOdak" class="primary" type="button" ${studySessionActive()?'disabled':''}>${studySessionActive()?'Oturumu bitirince güncelle':'Güncelle ve yeniden aç'}</button>`
 const button=node.querySelector('button')
 if(button)button.onclick=()=>{
  if(studySessionActive()){renderUpdateNotice();return}
  if(reloadReady){location.reload();return}
  if(!waitingWorker)return
  reloadStarted=true
  waitingWorker.postMessage({type:'SKIP_WAITING'})
 }
}
function pwaTimerStateChanged(){renderUpdateNotice()}
function registerPwa(){
 if(typeof navigator==='undefined'||!('serviceWorker'in navigator)||!isSecureContext)return
 navigator.serviceWorker.register('/service-worker.js').then(registration=>{
  workerRegistration=registration
  if(registration.waiting&&navigator.serviceWorker.controller){waitingWorker=registration.waiting;renderUpdateNotice()}
  registration.addEventListener('updatefound',()=>{
   const worker=registration.installing
   worker?.addEventListener('statechange',()=>{
    if(worker.state==='installed'&&navigator.serviceWorker.controller){waitingWorker=registration.waiting||worker;renderUpdateNotice()}
   })
  })
 }).catch(error=>console.error('Odak service worker kaydı yapılamadı.',error))
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(!reloadStarted)return
  reloadStarted=false;waitingWorker=null
  if(studySessionActive()){reloadReady=true;renderUpdateNotice();return}
  location.reload()
 })
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 installPrompt=event
 if(document.querySelector('.install-screen'))renderInstallScreen()
})
window.addEventListener('appinstalled',()=>{
 rememberInstallDismissal()
 if(document.querySelector('.install-screen'))installContinue()
})
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',registerPwa,{once:true})
else registerPwa()
