import { getApp, getApps, initializeApp } from 'firebase/app'
import { isFirebaseConfigured } from './firebaseConfig'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export async function initializeFirebase() {
  if (!isFirebaseConfigured) return null

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig)
  const [authSdk, firestoreSdk] = await Promise.all([
    import('firebase/auth'),
    import('firebase/firestore'),
  ])
  const googleProvider = new authSdk.GoogleAuthProvider()
  googleProvider.setCustomParameters({ prompt: 'select_account' })

  return {
    auth: authSdk.getAuth(app),
    db: firestoreSdk.getFirestore(app),
    googleProvider,
    authSdk,
    firestoreSdk,
  }
}
