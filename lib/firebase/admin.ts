import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import appletConfig from '../../firebase-applet-config.json'
import { EduverseApiError } from '@/lib/server/eduverse-http'

function cleanEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

const rawAppletProjectId =
  cleanEnv(appletConfig?.projectId) && appletConfig.projectId !== 'remixed-project-id'
    ? cleanEnv(appletConfig.projectId)
    : undefined

const hasAdminEnv = Boolean(
  cleanEnv(process.env.FIREBASE_ADMIN_CLIENT_EMAIL) &&
  cleanEnv(process.env.FIREBASE_ADMIN_PRIVATE_KEY),
)

const useAppletConfig = Boolean(rawAppletProjectId) && !(Boolean(cleanEnv(process.env.VERCEL)) && hasAdminEnv)
const appletProjectId = useAppletConfig ? rawAppletProjectId : undefined

const firestoreDatabaseId = appletProjectId
  ? cleanEnv(appletConfig.firestoreDatabaseId)
  : cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID)

function getAdminApp() {
  const existingApp = getApps().find((app) => app.name === '[DEFAULT]')
  if (existingApp) return existingApp

  const adminProjectId = cleanEnv(process.env.FIREBASE_ADMIN_PROJECT_ID)
  const publicProjectId = appletProjectId ?? cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)
  if (adminProjectId && publicProjectId && adminProjectId !== publicProjectId && !appletProjectId) {
    console.error('[eduverse-admin] Project ID mismatch between FIREBASE_ADMIN_PROJECT_ID and NEXT_PUBLIC_FIREBASE_PROJECT_ID.')
    throw new EduverseApiError('server-misconfigured', 'Konfigurasi proyek Firebase server dan klien tidak cocok.', 503)
  }

  const projectId = appletProjectId ?? adminProjectId ?? publicProjectId
  const clientEmail = cleanEnv(process.env.FIREBASE_ADMIN_CLIENT_EMAIL)
  const rawPrivateKey = cleanEnv(process.env.FIREBASE_ADMIN_PRIVATE_KEY)
  const privateKey = rawPrivateKey?.replace(/^["']|["']$/g, '').replace(/\\n/g, '\n')

  if (projectId && clientEmail && privateKey && !appletProjectId) {
    const serviceAccountProject = clientEmail.match(/@([^.]+)\.iam\.gserviceaccount\.com$/)?.[1]
    if (serviceAccountProject && serviceAccountProject !== projectId) {
      console.warn('[eduverse-admin] Service account domain project differs from configured projectId.')
    }
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    })
  }

  if (appletProjectId) {
    return initializeApp({ projectId: appletProjectId })
  }

  if (!projectId || !clientEmail || !privateKey) {
    throw new EduverseApiError('server-unavailable', 'Layanan workspace belum dikonfigurasi di server.', 503)
  }

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  })
}

export function getFirebaseAdminAuth() {
  return getAuth(getAdminApp())
}

export function getFirebaseAdminFirestore() {
  const app = getAdminApp()
  return firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app)
}
