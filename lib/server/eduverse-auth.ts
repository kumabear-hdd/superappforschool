import type { DecodedIdToken } from 'firebase-admin/auth'
import { getFirebaseAdminAuth, getFirebaseAdminFirestore } from '@/lib/firebase/admin'
import { EduverseApiError } from '@/lib/server/eduverse-http'
import { hasSchoolPermission, hasVerifiedEmail, isPlatformAdminRecord, parseBearerToken } from '@/lib/server/eduverse-policy'

export type AuthenticatedUser = {
  uid: string
  email?: string
  emailVerified: boolean
}

const invalidTokenCodes = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
])

function firebaseErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined
  return typeof error.code === 'string' ? error.code : undefined
}

export async function requireAuthenticatedUser(request: Request): Promise<AuthenticatedUser> {
  const token = parseBearerToken(request.headers.get('authorization'))
  if (!token) throw new EduverseApiError('unauthenticated', 'Masuk untuk melanjutkan.', 401)

  const adminAuth = getFirebaseAdminAuth()
  let decodedToken: DecodedIdToken
  try {
    decodedToken = await adminAuth.verifyIdToken(token)
  } catch (error) {
    if (invalidTokenCodes.has(firebaseErrorCode(error) ?? '')) {
      throw new EduverseApiError('unauthenticated', 'Sesi tidak valid atau sudah kedaluwarsa. Masuk kembali.', 401)
    }
    throw new EduverseApiError('unavailable', 'Identitas belum dapat diverifikasi. Coba lagi.', 503)
  }

  return {
    uid: decodedToken.uid,
    email: typeof decodedToken.email === 'string' ? decodedToken.email : undefined,
    emailVerified: hasVerifiedEmail(decodedToken.email_verified),
  }
}

export async function requireVerifiedUser(request: Request): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser(request)
  if (!user.emailVerified) {
    throw new EduverseApiError('failed-precondition', 'Verifikasi email diperlukan sebelum melanjutkan.', 412)
  }
  return user
}

export async function isPlatformAdmin(uid: string): Promise<boolean> {
  const snapshot = await getFirebaseAdminFirestore().doc(`platform_users/${uid}`).get()
  return isPlatformAdminRecord(snapshot.data())
}

export async function requirePlatformAdmin(request: Request): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser(request)
  if (!(await isPlatformAdmin(user.uid))) {
    throw new EduverseApiError('permission-denied', 'Akses konsol platform memerlukan peran super admin.', 403)
  }
  return user
}

export async function requireSchoolPermission(uid: string, schoolId: string, permission: string) {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(schoolId)) {
    throw new EduverseApiError('invalid-argument', 'Workspace sekolah tidak valid.', 400)
  }

  const memberSnapshot = await getFirebaseAdminFirestore().doc(`schools/${schoolId}/members/${uid}`).get()
  const member = memberSnapshot.data()
  if (!memberSnapshot.exists || !member || member.uid !== uid || member.status !== 'active') {
    throw new EduverseApiError('permission-denied', 'Akun tidak memiliki keanggotaan aktif pada workspace ini.', 403)
  }
  if (!hasSchoolPermission(member, uid, permission)) {
    throw new EduverseApiError('permission-denied', 'Peran Anda tidak memiliki izin untuk tindakan ini.', 403)
  }
  return member
}
