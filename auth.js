'use strict'
// Firebase Authentication Web SDK sarmalayıcısı (build adımı olmadan resmi CDN modülleri).
const FIREBASE_SDK_VERSION = '11.6.1'
let _fbPromise = null
let _fbAuth = null
let _fbMod = null
let _fbUser = null
let _authListener = null
let _authUnsubscribe = null

const FIREBASE_ERRORS_TR = {
  'auth/web-storage-unsupported': 'Geçici oturum bilgileri kaydedilemedi. Safari üzerinden yeniden dene.',
  'auth/invalid-email': 'Geçerli bir e-posta adresi gir.',
  'auth/user-disabled': 'Bu hesap devre dışı bırakılmış.',
  'auth/user-not-found': 'E-posta veya şifre hatalı.',
  'auth/wrong-password': 'E-posta veya şifre hatalı.',
  'auth/invalid-credential': 'E-posta veya şifre hatalı.',
  'auth/email-already-in-use': 'Bu e-posta adresi zaten kayıtlı. Giriş yapmayı dene.',
  'auth/weak-password': 'Şifren en az 6 karakter olmalı.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.',
  'auth/network-request-failed': 'Bağlantı hatası. İnternet bağlantını kontrol edip yeniden dene.',
  'auth/popup-closed-by-user': 'Google giriş penceresi kapatıldı.',
  'auth/cancelled-popup-request': 'Önceki giriş penceresi iptal edildi.',
  'auth/popup-blocked': 'Tarayıcı açılır pencereyi engelledi. İzin verip tekrar dene.',
  'auth/unauthorized-domain': 'Bu alan adı Firebase Authentication ayarlarında yetkilendirilmemiş.',
  'auth/operation-not-allowed': 'Bu giriş yöntemi Firebase Console’da henüz etkinleştirilmemiş.',
  'auth/requires-recent-login': 'Güvenlik için hesabını silmeden önce çıkış yapıp yeniden giriş yapman gerekiyor.',
  'auth/missing-email': 'Önce e-posta adresini gir.',
  'auth/account-exists-with-different-credential': 'Bu e-posta adresi farklı bir giriş yöntemiyle zaten kayıtlı.'
}

function authErrorMessage(error) {
  const code = error?.code || ''
  if (FIREBASE_ERRORS_TR[code]) return FIREBASE_ERRORS_TR[code]
  if (error?.message && !String(error.message).startsWith('Firebase:')) return error.message
  return 'Kimlik doğrulama işlemi tamamlanamadı. Yeniden dene.'
}

const googlePendingKey='odak-google-return'
let googleReturnError=''
// iPhone and iPad can lose the state Firebase keeps on its own domain, in the
// installed app and in browser tabs. There the whole flow stays on this site;
// each address must be an allowed return address of the Google OAuth client.
function iosGoogleRedirect(){
  return /^(hubblestudy\.com\.tr|(.+\.)?odak-yks\.pages\.dev)$/.test(new URL(location.href).hostname) &&
    (/iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
}
function clearGoogleReturn(){
  try { sessionStorage.removeItem(googlePendingKey) } catch {}
}
async function finishGoogleReturn(auth,mod){
  let keep
  try { keep=sessionStorage.getItem(googlePendingKey) } catch { return }
  if(keep!=='1'&&keep!=='0')return
  try {
    const result=await mod.getRedirectResult(auth)
    if(result?.user)await rememberOfflineChoice(result.user,keep==='1')
    else if(!auth.currentUser)googleReturnError='Google girişi tamamlanmadı. Tekrar dene.'
  } catch(e){ googleReturnError=authErrorMessage(e) }
  finally { clearGoogleReturn() }
}

async function loadFirebaseAuth() {
  if (!isFirebaseConfigured()) {
    const err = new Error('Firebase yapılandırması henüz tamamlanmamış. Lütfen daha sonra yeniden dene.')
    err.code = 'odak/firebase-not-configured'
    throw err
  }
  if (_fbPromise) return _fbPromise
  _fbPromise = (async () => {
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`
    const [appMod, authMod] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`)
    ])
    const config=iosGoogleRedirect()?{...OD_FIREBASE_CONFIG,authDomain:new URL(location.href).hostname}:OD_FIREBASE_CONFIG
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(config)
    // Keep the same durable storage at initialization and sign-in. getAuth()
    // prefers IndexedDB and could migrate a localStorage session out from
    // under another open tab. Include IndexedDB to recover existing sessions.
    const auth = authMod.initializeAuth(app, firebaseAuthOptions(authMod))
    auth.languageCode = 'tr'
    _fbAuth = auth
    _fbMod = authMod
    if (pendingSignout()) {
      await authMod.signOut(auth)
      clearPendingSignout()
      clearGoogleReturn()
    } else if(iosGoogleRedirect())await finishGoogleReturn(auth,authMod)
    if (_authListener) {
      _authUnsubscribe?.()
      _authUnsubscribe=authMod.onAuthStateChanged(auth, user => {
        _fbUser = user
        _authListener(user)
      })
    }
    return { auth, mod: authMod }
  })().catch(err => {
    _fbPromise = null
    _fbAuth = null
    _fbMod = null
    throw err
  })
  return _fbPromise
}

function observeFirebaseAuth(callback, onError=()=>{}) {
  _authListener = callback
  if (_fbAuth && _fbMod) {
    _authUnsubscribe?.()
    _authUnsubscribe=_fbMod.onAuthStateChanged(_fbAuth, user => {
      _fbUser = user
      callback(user)
    })
    return _authUnsubscribe
  }
  loadFirebaseAuth().catch(onError)
  return () => { if (_authListener === callback) _authListener = null }
}

// Firebase may migrate a legacy LOCAL session from localStorage to IndexedDB
// during initialization. Inspect only storage key existence in the pinned SDK;
// never read credentials or alter Firebase persistence. Unknown => no migration.
function firebaseIndexedKeyExists(storageKey) {
  return new Promise(resolve=>{
    if(typeof indexedDB==='undefined')return resolve(false)
    let settled=false
    const finish=result=>{if(!settled){settled=true;clearTimeout(timeout);resolve(result)}}
    const timeout=setTimeout(()=>finish(false),800)
    try{
      const request=indexedDB.open('firebaseLocalStorageDb')
      request.onupgradeneeded=()=>{request.transaction.abort();finish(false)}
      request.onerror=request.onblocked=()=>finish(false)
      request.onsuccess=()=>{
        const connection=request.result
        if(settled){connection.close();return}
        try{
          const transaction=connection.transaction('firebaseLocalStorage','readonly')
          // getKey returns only the primary key, never the credential object.
          const lookup=transaction.objectStore('firebaseLocalStorage').getKey(storageKey)
          let exists=false
          lookup.onsuccess=()=>{exists=lookup.result!==undefined}
          transaction.oncomplete=()=>{connection.close();finish(exists)}
          transaction.onerror=transaction.onabort=()=>{connection.close();finish(false)}
        }catch{connection.close();finish(false)}
      }
    }catch{finish(false)}
  })
}
async function firebaseRememberedSession(user) {
  if (!user?.uid || pendingSignout() || currentFirebaseUser()?.uid !== user.uid) return false
  try {
    const appName = _fbAuth?.app?.name || '[DEFAULT]'
    const storageKey = 'firebase:authUser:' + OD_FIREBASE_CONFIG.apiKey + ':' + appName
    const hasKey = storage => Array.from({length:storage.length},(_,i)=>storage.key(i)).includes(storageKey)
    if(hasKey(sessionStorage))return false
    const remembered=hasKey(localStorage)||await firebaseIndexedKeyExists(storageKey)
    return remembered&&!hasKey(sessionStorage)&&!pendingSignout()&&currentFirebaseUser()?.uid===user.uid
  } catch { return false }
}

function firebaseLoginPersistence(mod,keep){
  return keep ? mod.browserLocalPersistence : mod.browserSessionPersistence
}
function firebaseAuthOptions(mod){
  return {
    persistence:[firebaseLoginPersistence(mod,true),mod.indexedDBLocalPersistence,firebaseLoginPersistence(mod,false)],
    popupRedirectResolver:mod.browserPopupRedirectResolver
  }
}

async function applyAuthPersistence(keep) {
  const { auth, mod } = await loadFirebaseAuth()
  if (pendingSignout()) { await mod.signOut(auth); clearPendingSignout() }
  if (!keep) revokeOfflineAccess()
  await mod.setPersistence(auth, firebaseLoginPersistence(mod,keep))
  return { auth, mod }
}

async function signInWithGoogle(keep = true) {
  const { auth, mod } = await applyAuthPersistence(keep)
  const provider = new mod.GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  if(iosGoogleRedirect()){
    const choice=keep?'1':'0'
    try {
      sessionStorage.setItem(googlePendingKey,choice)
      if(sessionStorage.getItem(googlePendingKey)!==choice)throw new Error()
    } catch {
      clearGoogleReturn()
      throw new Error('Hubble geçici oturum bilgilerini kaydedemedi. Gizli olmayan bir sekmede dene veya e-posta ile giriş yap.')
    }
    // Going back from Google may revive this page with its buttons still locked.
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()},{once:true})
    try { await mod.signInWithRedirect(auth,provider); return null }
    catch(e){ clearGoogleReturn(); throw e }
  }
  const cred = await mod.signInWithPopup(auth, provider)
  _fbUser = cred.user
  await rememberOfflineChoice(cred.user,keep)
  return cred.user
}

async function signUpWithEmail(name, email, password, keep = true) {
  const { auth, mod } = await applyAuthPersistence(keep)
  const cred = await mod.createUserWithEmailAndPassword(auth, email, password)
  if (name) {
    try { await mod.updateProfile(cred.user, { displayName: name }) } catch {}
  }
  try { await mod.sendEmailVerification(cred.user) } catch {}
  _fbUser = cred.user
  await rememberOfflineChoice(cred.user,keep)
  return cred.user
}

async function signInWithEmail(email, password, keep = true) {
  const { auth, mod } = await applyAuthPersistence(keep)
  const cred = await mod.signInWithEmailAndPassword(auth, email, password)
  _fbUser = cred.user
  await rememberOfflineChoice(cred.user,keep)
  return cred.user
}

async function resendVerificationEmail() {
  const { auth, mod } = await loadFirebaseAuth()
  if (!auth.currentUser) throw new Error('Önce hesabına giriş yap.')
  await mod.sendEmailVerification(auth.currentUser)
}

async function reloadAuthUser() {
  const { auth } = await loadFirebaseAuth()
  if (!auth.currentUser) return null
  await auth.currentUser.reload()
  _fbUser = auth.currentUser
  return _fbUser
}

async function resetPassword(email) {
  const { auth, mod } = await loadFirebaseAuth()
  await mod.sendPasswordResetEmail(auth, email)
}

async function getFirebaseToken(forceRefresh = false) {
  const { auth } = await loadFirebaseAuth()
  const user = auth.currentUser
  if (!user) return ''
  return user.getIdToken(forceRefresh)
}

async function signOutFirebase() {
  markPendingSignout()
  revokeOfflineAccess()
  if (!_fbAuth || !_fbMod) { _fbUser = null; return }
  await _fbMod.signOut(_fbAuth)
  _fbUser = null
  clearPendingSignout()
}

function currentFirebaseUser() {
  return _fbAuth ? _fbAuth.currentUser : _fbUser || null
}
