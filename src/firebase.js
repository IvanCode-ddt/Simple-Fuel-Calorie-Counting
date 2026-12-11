import { getApp, getApps, initializeApp } from 'firebase/app'
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig'

export async function initializeFirebase() {
  if (!isFirebaseConfigured) return null

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig)
  const authSdk = await import('firebase/auth')
  const googleProvider = new authSdk.GoogleAuthProvider()
  googleProvider.setCustomParameters({ prompt: 'select_account' })

  let firestorePromise
  return {
    auth: authSdk.getAuth(app),
    googleProvider,
    authSdk,
    loadFirestore() {
      if (!firestorePromise) {
        firestorePromise = import('firebase/firestore')
          .then((firestoreSdk) => ({
            db: firestoreSdk.getFirestore(app),
            firestoreSdk,
          }))
          .catch((error) => {
            firestorePromise = null
            throw error
          })
      }
      return firestorePromise
    },
  }
}
