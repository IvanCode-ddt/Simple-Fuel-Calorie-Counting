export function cleanEnv(value) {
  return typeof value === 'string' ? value.trim().replace(/^["']|["']$/g, '') : ''
}

export const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
}

export const isFirebaseConfigured = Object.values(firebaseConfig).every(Boolean)

export const allowedEmails = cleanEnv(import.meta.env.VITE_ALLOWED_EMAILS)
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean)
