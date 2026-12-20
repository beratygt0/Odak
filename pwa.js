'use strict'

const installDismissedKey='odak-install-dismissed'
let dismissedInMemory=false
let installPrompt=null,installContinue=()=>{},workerRegistration=null,waitingWorker=null,waitingRelease=null,reloadReady=false,reloadStarted=false
const pageRelease=document.querySelector('meta[name="odak-release"]')?.getAttribute?.('content')||''
const isStandalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
const isMobileInstallTarget=()=>/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
function installDismissed(){
 if(dismissedInMemory)return true
 try{if(localStorage.getItem(installDismissedKey)==='1')return true}catch{}
 // Migrate a dismissal from previous versions in the current browser session.
 try{if(sessionStorage.getItem(installDismissedKey)==='1'){rememberInstallDismissal();return true}}catch{}
 return false
}
function rememberInstallDismissal(){
 dismissedInMemory=true
 try{localStorage.setItem(installDismissedKey,'1')}catch{}
 try{sessionStorage.setItem(installDismissedKey,'1')}catch{}
}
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
  <p class="install-note">Safari ile uygulamanın oturum bilgileri ayrı olabilir. Kurulumdan sonra aynı hesabınla giriş yapabilirsin.</p>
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
 if(typeof navigator==='undefined'||navigator.onLine===false||isStandalone()||!isMobileInstallTarget()||installDismissed())return false
 installContinue=continueAction
 rememberInstallDismissal()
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
// A navigation may already have fetched the latest HTML and scripts while an
// older service worker still controls it. Compare the actual page release
// with the installing/controlling worker before considering a page refresh.
function requestWorkerRelease(worker){
 return new Promise(resolve=>{
  if(!worker||typeof MessageChannel==='undefined')return resolve('')
  const channel=new MessageChannel()
  let finished=false,timeout
  const finish=release=>{
   if(finished)return
   finished=true;clearTimeout(timeout);channel.port1.close();resolve(release)
  }
  channel.port1.onmessage=event=>finish(typeof event.data?.release==='string'?event.data.release:'')
  timeout=setTimeout(()=>finish(''),1000)
  try{worker.postMessage({type:'GET_RELEASE'},[channel.port2])}catch{finish('')}
 })
}
const releaseDiffers=release=>!!release&&!!pageRelease&&release!==pageRelease
function accountOpening(){
 return !!((typeof authStartupPending!=='undefined'&&authStartupPending)||
  (typeof opening!=='undefined'&&opening)||(typeof offlineOpening!=='undefined'&&offlineOpening))
}
function studySessionActive(){
 try{
  // A reload must not interrupt a timer, form, account opening or write.
  return !!((typeof active==='function'&&(typeof db==='undefined'||db)&&active())||
   (typeof dlg!=='undefined'&&dlg.open)||document.activeElement?.closest?.('form')&&document.activeElement?.value||accountOpening()||
   (typeof offlineResuming!=='undefined'&&offlineResuming)||(typeof dirty!=='undefined'&&dirty)||
   (typeof writing!=='undefined'&&writing)||(typeof deleting!=='undefined'&&deleting)||(typeof reading!=='undefined'&&reading))
 }catch{return true}
}
function visibleStudyTimer(){
 try{return !document.hidden&&!accountOpening()&&typeof db!=='undefined'&&!!db&&!!active()&&!document.querySelector('#inside')?.hidden}
 catch{return false}
}
function renderUpdateNotice(){
 const node=document.querySelector('#pwa-update')
 if(!node)return
 // Only a genuinely different release delayed by an actual study timer
 // warrants this notice. Account restoration and ordinary saves are silent.
 if((reloadReady||waitingWorker&&releaseDiffers(waitingRelease))&&navigator.onLine!==false&&visibleStudyTimer()){
  node.removeAttribute('hidden')
  node.setAttribute('aria-busy','true')
  const message='<p>Çalışman bitince Odak otomatik güncellenecek.</p>'
  if(node.innerHTML!==message)node.innerHTML=message
 }else{
  node.setAttribute('hidden','')
  node.removeAttribute('aria-busy')
 }
}
function pwaTimerStateChanged(){
 renderUpdateNotice()
 if(reloadStarted||navigator.onLine===false)return
 if(reloadReady){
  if(studySessionActive())return
  reloadReady=false;reloadStarted=true;location.reload();return
 }
 if(waitingWorker&&waitingRelease!==null){
  // Installing the cache for a page already on that exact release doesn't
  // require a reload or a timer warning. Unknown legacy workers remain silent.
  if(!(waitingRelease&&waitingRelease===pageRelease)&&studySessionActive())return
  reloadStarted=true
  try{waitingWorker.postMessage({type:'SKIP_WAITING'})}
  catch{reloadStarted=false}
 }
}
async function queueWaitingWorker(worker){
 if(!worker||waitingWorker===worker)return
 waitingWorker=worker;waitingRelease=null;reloadStarted=false
 renderUpdateNotice()
 const release=await requestWorkerRelease(worker)
 if(waitingWorker!==worker)return
 waitingRelease=release;pwaTimerStateChanged()
}
function registerPwa(){
 if(typeof navigator==='undefined'||!('serviceWorker'in navigator)||!isSecureContext)return
 let hadController=!!navigator.serviceWorker.controller,controllerGeneration=0
 navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'}).then(registration=>{
  workerRegistration=registration
  if(registration.waiting&&navigator.serviceWorker.controller)void queueWaitingWorker(registration.waiting)
  registration.addEventListener('updatefound',()=>{
   const worker=registration.installing
   worker?.addEventListener('statechange',()=>{
    if(worker.state==='installed'&&navigator.serviceWorker.controller)void queueWaitingWorker(registration.waiting||worker)
   })
  })
  const check=()=>{if(!document.hidden&&navigator.onLine!==false)registration.update().catch(()=>{})}
  window.addEventListener('online',check)
  document.addEventListener('visibilitychange',check)
 }).catch(error=>console.error('Odak service worker kaydı yapılamadı.',error))
 navigator.serviceWorker.addEventListener('controllerchange',async()=>{
  const generation=++controllerGeneration,first=!hadController
  hadController=true;reloadStarted=false;waitingWorker=null;waitingRelease=null;reloadReady=false
  renderUpdateNotice()
  if(first)return
  const release=await requestWorkerRelease(navigator.serviceWorker.controller)
  if(generation!==controllerGeneration)return
  // A worker without this protocol (old installed versions) is not evidence
  // that this page is outdated. The next navigation remains network-first.
  reloadReady=releaseDiffers(release)
  pwaTimerStateChanged()
 })
 // Re-evaluate locally after asynchronous saves/opens without extra API requests.
 setInterval(()=>{if(waitingWorker||reloadReady)pwaTimerStateChanged()},1000)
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
