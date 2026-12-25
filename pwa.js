'use strict'

const installDismissedKey='odak-install-dismissed'
let dismissedInMemory=false
let installPrompt=null,installContinue=()=>{},workerRegistration=null,waitingWorker=null,waitingRelease=null,reloadReady=false,reloadStarted=false
const pageRelease=document.querySelector('meta[name="odak-release"]')?.getAttribute?.('content')||''
const isStandalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
const isMobileInstallTarget=()=>/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
const ownPlatform=()=>/Android/i.test(navigator.userAgent)?'android':isMobileInstallTarget()?'ios':''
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
const androidInstallNote=()=>installPrompt?'Yükle’ye dokun ve onayla. Hepsi bu!':'Chrome’un üç nokta menüsünden yükleme seçeneğine dokun.'
function refreshAndroidInstall(root,installed=false){
 const note=root?.querySelector('#androidInstallNote')
 if(!note)return
 note.textContent=installed?'Hubble yüklendi.':androidInstallNote()
 const action=root.querySelector('#installAction')
 if(action)action.hidden=installed||!installPrompt
}
function installGuideMarkup(platform=''){
 const steps=platform==='ios'?[
  'Safari’de Hubble’ı aç ve <b>Paylaş</b> düğmesine dokun.',
  '<b>Ana Ekrana Ekle</b> seçeneğini seç.',
  'Varsa <b>Web Uygulaması Olarak Aç</b> seçeneğini etkin bırak ve <b>Ekle</b>’ye dokun.'
 ]:[]
 return `<div class="pwa-guide">
  <div class="two" role="group" aria-label="Cihazını seç">
   <button type="button" id="installAndroid" class="${platform==='android'?'primary':'soft'}" aria-pressed="${platform==='android'}">Android</button>
   <button type="button" id="installIos" class="${platform==='ios'?'primary':'soft'}" aria-pressed="${platform==='ios'}">iOS</button>
  </div>
  ${steps.length?`<ol class="install-steps">${steps.map((step,i)=>`<li><span class="install-step-number">${i+1}</span><span>${step}</span></li>`).join('')}</ol>`:''}
  ${platform==='android'?`<p class="install-note" id="androidInstallNote">${androidInstallNote()}</p>`:''}
  <button id="installAction" class="primary full" type="button" ${platform==='android'&&installPrompt?'':'hidden'}>Hubble’ı yükle</button>
 </div>`
}
function bindInstallGuide(root,platform,render,onAccepted){
 root.querySelector('#installAndroid').onclick=()=>render('android')
 root.querySelector('#installIos').onclick=()=>render('ios')
 const button=root.querySelector('#installAction')
 button.onclick=async()=>{
  if(platform!=='android'||!installPrompt)return
  const prompt=installPrompt
  installPrompt=null;button.hidden=true
  try{
   await prompt.prompt()
   const choice=await prompt.userChoice
   if(choice.outcome==='accepted'){rememberInstallDismissal();onAccepted();return}
  }catch{} // Fall back to the browser menu.
  refreshAndroidInstall(root)
 }
}
function renderInstallScreen(platform=ownPlatform()){
 const gate=document.querySelector('#gate')
 gate.hidden=false
 gate.innerHTML=`<section class="install-screen" aria-labelledby="installTitle">
  <div class="install-brand"><img src="/odak-pwa.svg" alt=""><span>Hubble · YKS Takip</span></div>
  <h1 id="installTitle">Hubble hep yanında.</h1>
  <p>Telefonuna yükle, uygulama gibi açılsın.</p>
  ${installGuideMarkup(platform)}
  <button id="continueBrowser" class="text" type="button">Şimdilik tarayıcıdan devam et</button>
 </section>`
 const finish=()=>{
  if(!document.querySelector('.install-screen'))return
  rememberInstallDismissal();installContinue()
 }
 gate.querySelector('#continueBrowser').onclick=finish
 bindInstallGuide(gate,platform,renderInstallScreen,finish)
}
function maybeShowInstallScreen(continueAction){
 if(typeof navigator==='undefined'||navigator.onLine===false||isStandalone()||!isMobileInstallTarget()||installDismissed())return false
 installContinue=continueAction
 rememberInstallDismissal()
 renderInstallScreen()
 return true
}
function openInstallGuide(platform=ownPlatform()){
 dlg.innerHTML=`<section id="installGuideDialog" aria-labelledby="installGuideTitle">
  <h2 id="installGuideTitle">Hubble’ı yükle</h2>
  ${installGuideMarkup(platform)}
  <button id="closeInstallGuide" type="button" class="text full">Kapat</button>
 </section>`
 const close=()=>{if(dlg.open&&dlg.querySelector('#installGuideDialog'))dlg.close()}
 dlg.querySelector('#closeInstallGuide').onclick=close
 bindInstallGuide(dlg,platform,openInstallGuide,close)
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function authInstallButton(){
 return isMobileInstallTarget()&&!isStandalone()?'<button type="button" class="soft full auth-install" id="authInstallAction">Hubble’ı yükle</button>':''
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
  const message='<p>Çalışman bitince Hubble otomatik güncellenecek.</p>'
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
 }).catch(error=>console.error('Hubble service worker kaydı yapılamadı.',error))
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
 // Keep the selected device and update the one-line instruction in place.
 for(const root of [document.querySelector('#gate'),document.querySelector('dialog')])refreshAndroidInstall(root)
})
window.addEventListener('appinstalled',()=>{
 installPrompt=null
 rememberInstallDismissal()
 for(const root of [document.querySelector('#gate'),document.querySelector('dialog')])refreshAndroidInstall(root,true)
})
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',registerPwa,{once:true})
else registerPwa()
