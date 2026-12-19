'use strict'

// Firebase Web istemci yapılandırması.
const OD_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCy0vsmWbLRusZXd1YwExsU54ZgxzByNDU',
  authDomain: 'odak-1bfed.firebaseapp.com',
  projectId: 'odak-1bfed',
  appId: '1:143048992431:web:2711b9a1426481dbe4565a'
}

function isFirebaseConfigured() {
  return Boolean(
    typeof OD_FIREBASE_CONFIG === 'object' &&
    OD_FIREBASE_CONFIG.apiKey &&
    OD_FIREBASE_CONFIG.authDomain &&
    OD_FIREBASE_CONFIG.projectId &&
    OD_FIREBASE_CONFIG.appId
  )
}