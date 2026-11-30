import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage'

export type FirebaseServices = {
  app: FirebaseApp
  auth: Auth
  db: Firestore
  storage: FirebaseStorage
}

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export function isFirebaseConfigured() {
  return Object.values(config).every((value) => Boolean(value))
}

let cachedServices: FirebaseServices | null = null
let emulatorConnected = false

export function getFirebaseServices(): FirebaseServices | null {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) return null
  if (cachedServices) return cachedServices

  const app = getApps().length ? getApp() : initializeApp(config)
  const services = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    storage: getStorage(app),
  }

  if (!emulatorConnected && process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true') {
    connectFirestoreEmulator(services.db, '127.0.0.1', 8080)
    connectStorageEmulator(services.storage, '127.0.0.1', 9199)
    emulatorConnected = true
  }

  cachedServices = services
  return services
}
