import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage'
import appletConfig from '../../firebase-applet-config.json'

export type FirebaseServices = {
  app: FirebaseApp
  auth: Auth
  db: Firestore
  storage: FirebaseStorage
}

function cleanEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

const envConfig = {
  apiKey: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
}

const hasEnvConfig = Boolean(
  envConfig.apiKey &&
  envConfig.authDomain &&
  envConfig.projectId &&
  envConfig.appId,
)

const hasAppletConfig = Boolean(
  cleanEnv(appletConfig?.apiKey) &&
  cleanEnv(appletConfig?.authDomain) &&
  cleanEnv(appletConfig?.projectId) &&
  appletConfig.projectId !== 'remixed-project-id' &&
  cleanEnv(appletConfig?.appId),
)

const preferVercelEnv = Boolean(cleanEnv(process.env.NEXT_PUBLIC_VERCEL_ENV)) && hasEnvConfig
const useAppletConfig = hasAppletConfig && !preferVercelEnv

const config = useAppletConfig
  ? {
      apiKey: cleanEnv(appletConfig.apiKey),
      authDomain: cleanEnv(appletConfig.authDomain),
      projectId: cleanEnv(appletConfig.projectId),
      storageBucket: cleanEnv(appletConfig.storageBucket),
      messagingSenderId: cleanEnv(appletConfig.messagingSenderId),
      appId: cleanEnv(appletConfig.appId),
    }
  : envConfig

const firestoreDatabaseId = useAppletConfig
  ? cleanEnv(appletConfig.firestoreDatabaseId)
  : cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID)

export function isFirebaseConfigured() {
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId)
}

let cachedServices: FirebaseServices | null = null
let emulatorConnected = false

export function getFirebaseServices(): FirebaseServices | null {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) return null
  if (cachedServices) return cachedServices

  const app = getApps().length ? getApp() : initializeApp(config)
  const db = firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app)

  const services = {
    app,
    auth: getAuth(app),
    db,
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
