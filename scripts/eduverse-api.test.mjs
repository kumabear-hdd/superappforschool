import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isPopupBlockedErrorCode, sanitizeFirebaseConfigValue, shouldFallbackToRedirectSignIn } from '../lib/firebase/auth-flow.ts'
import { buildAuthDiagnostic, extractFirebaseErrorCode, mapAuthErrorMessage, mapFirestoreProfileErrorMessage } from '../lib/firebase/auth-messages.ts'
import { getWorkspacesSwrKey } from '../lib/firebase/workspace-state.ts'
import { apiResponse, EduverseApiError, readJsonObject } from '../lib/server/eduverse-http.ts'
import { hasSchoolPermission, hasVerifiedEmail, isActiveSchoolRecord, isPlatformAdminRecord, parseBearerToken } from '../lib/server/eduverse-policy.ts'

test('Bearer authentication rejects missing and malformed credentials', () => {
  assert.equal(parseBearerToken(null), null)
  assert.equal(parseBearerToken(''), null)
  assert.equal(parseBearerToken('Basic abc123'), null)
  assert.equal(parseBearerToken('Bearer token extra'), null)
  assert.equal(parseBearerToken('Bearer abc123'), 'abc123')
})

test('cross-tenant membership cannot grant access to another school', () => {
  const tenantMember = { uid: 'teacher-1', status: 'active', permissions: ['students.read', 'students.create'] }
  assert.equal(hasSchoolPermission(tenantMember, 'attacker-2', 'students.read'), false)
  assert.equal(hasSchoolPermission(tenantMember, 'teacher-1', 'students.read'), true)
})

test('inactive memberships and ungranted operations are denied', () => {
  assert.equal(hasSchoolPermission({ uid: 'teacher-1', status: 'disabled', permissions: ['students.create'] }, 'teacher-1', 'students.create'), false)
  assert.equal(hasSchoolPermission({ uid: 'teacher-1', status: 'active', permissions: ['students.read'] }, 'teacher-1', 'students.create'), false)
  assert.equal(hasSchoolPermission(null, 'teacher-1', 'students.read'), false)
})

test('inactive or missing school records are denied', () => {
  assert.equal(isActiveSchoolRecord({ status: 'active' }), true)
  assert.equal(isActiveSchoolRecord({ status: 'suspended' }), false)
  assert.equal(isActiveSchoolRecord(undefined), false)
})

test('email verification requires strict boolean true', () => {
  assert.equal(hasVerifiedEmail(true), true)
  assert.equal(hasVerifiedEmail(false), false)
  assert.equal(hasVerifiedEmail('true'), false)
  assert.equal(hasVerifiedEmail(undefined), false)
})

test('platform access requires an active super-admin record', () => {
  assert.equal(isPlatformAdminRecord({ status: 'active', role: 'super_admin' }), true)
  assert.equal(isPlatformAdminRecord({ status: 'active', role: 'school_owner' }), false)
  assert.equal(isPlatformAdminRecord({ status: 'disabled', role: 'super_admin' }), false)
  assert.equal(isPlatformAdminRecord(undefined), false)
})

test('unauthenticated API errors return 401 with no-store headers', async () => {
  const response = await apiResponse(async () => {
    throw new EduverseApiError('unauthenticated', 'Masuk untuk melanjutkan.', 401)
  })
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), {
    error: { code: 'unauthenticated', message: 'Masuk untuk melanjutkan.' },
  })
})

test('precondition, permission, and server config errors preserve HTTP status codes', async () => {
  const unverified = await apiResponse(async () => {
    throw new EduverseApiError('failed-precondition', 'Verifikasi email diperlukan sebelum melanjutkan.', 412)
  })
  assert.equal(unverified.status, 412)

  const forbidden = await apiResponse(async () => {
    throw new EduverseApiError('permission-denied', 'Akses konsol platform memerlukan peran super admin.', 403)
  })
  assert.equal(forbidden.status, 403)

  const misconfigured = await apiResponse(async () => {
    throw new EduverseApiError('server-misconfigured', 'Konfigurasi proyek Firebase server dan klien tidak cocok.', 503)
  })
  assert.equal(misconfigured.status, 503)
})

test('readJsonObject enforces application/json and plain object payloads', async () => {
  const badContentType = new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '{}',
  })
  await assert.rejects(() => readJsonObject(badContentType), (error) => error instanceof EduverseApiError && error.status === 415)

  const arrayPayload = new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '[]',
  })
  await assert.rejects(() => readJsonObject(arrayPayload), (error) => error instanceof EduverseApiError && error.status === 400)

  const validPayload = new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: '{"schoolId":"school-1"}',
  })
  assert.deepEqual(await readJsonObject(validPayload), { schoolId: 'school-1' })
})

test('Firebase Auth v13 and Firestore profile error mapping distinguishes failure steps safely', () => {
  assert.equal(extractFirebaseErrorCode({ code: 'auth/operation-not-allowed' }), 'auth/operation-not-allowed')
  assert.equal(extractFirebaseErrorCode({ code: 'secret token with spaces' }), '')
  assert.match(mapAuthErrorMessage('auth/operation-not-allowed'), /belum diaktifkan/i)
  assert.match(mapAuthErrorMessage('auth/password-does-not-meet-requirements'), /kebijakan keamanan/i)
  assert.match(mapAuthErrorMessage('auth/admin-restricted-operation'), /dibatasi/i)
  assert.match(mapAuthErrorMessage('auth/invalid-api-key'), /kunci API/i)
  assert.match(mapAuthErrorMessage('auth/custom-future-code'), /auth\/custom-future-code/)

  assert.match(mapFirestoreProfileErrorMessage('permission-denied'), /Akun autentikasi berhasil dibuat.*permission-denied/i)
  assert.match(mapFirestoreProfileErrorMessage('unavailable'), /Cloud Firestore sedang tidak tersedia/i)
  assert.match(mapFirestoreProfileErrorMessage('not-found'), /database Cloud Firestore belum tersedia/i)
})

test('buildAuthDiagnostic preserves server-converted Firebase codes and classifies non-Firebase errors', () => {
  const refererError = { code: 'auth/requests-from-referer-https://eduverse.vercel.app-are-blocked.' }
  const refererDiagnostic = buildAuthDiagnostic('auth-signup', refererError)
  assert.equal(refererDiagnostic.stage, 'auth-signup')
  assert.equal(refererDiagnostic.errorCode, 'auth/requests-from-referer-[url]-are-blocked.')
  assert.equal(refererDiagnostic.errorSource, 'firebase-auth')
  assert.match(refererDiagnostic.safeMessage, /HTTP referrer/i)

  const apiKeySentenceError = { code: 'auth/api-key-not-valid.-please-pass-a-valid-api-key.' }
  const apiKeyDiagnostic = buildAuthDiagnostic('auth-signup', apiKeySentenceError)
  assert.equal(apiKeyDiagnostic.errorCode, 'auth/api-key-not-valid.-please-pass-a-valid-api-key.')
  assert.match(apiKeyDiagnostic.safeMessage, /NEXT_PUBLIC_FIREBASE_API_KEY/)

  const fetchError = new TypeError('Failed to fetch')
  const networkDiagnostic = buildAuthDiagnostic('auth-signup', fetchError)
  assert.equal(networkDiagnostic.stage, 'auth-signup')
  assert.equal(networkDiagnostic.errorCode, null)
  assert.equal(networkDiagnostic.errorSource, 'browser-network')
  assert.match(networkDiagnostic.safeMessage, /TypeError/)

  const recaptchaError = new Error('No reCAPTCHA enterprise script loaded.')
  const recaptchaDiagnostic = buildAuthDiagnostic('auth-signup', recaptchaError)
  assert.equal(recaptchaDiagnostic.stage, 'auth-signup')
  assert.equal(recaptchaDiagnostic.errorCode, null)
  assert.equal(recaptchaDiagnostic.errorSource, 'firebase-auth')
  assert.match(recaptchaDiagnostic.safeMessage, /reCAPTCHA/)

  const initError = new Error('IndexedDB unavailable')
  const initDiagnostic = buildAuthDiagnostic('firebase-init', initError)
  assert.equal(initDiagnostic.stage, 'firebase-init')
  assert.equal(initDiagnostic.errorCode, null)
  assert.equal(initDiagnostic.errorSource, 'firebase-init')
})

test('getWorkspacesSwrKey stays stable across token refreshes and gates on verified email', () => {
  assert.equal(getWorkspacesSwrKey(null, true), null)
  assert.equal(getWorkspacesSwrKey('', true), null)
  assert.equal(getWorkspacesSwrKey('   ', true), null)
  assert.equal(getWorkspacesSwrKey('uid-123', false), null)
  assert.deepEqual(getWorkspacesSwrKey('uid-123', true), ['my-schools', 'uid-123'])
  assert.deepEqual(getWorkspacesSwrKey(' uid-123 ', true), ['my-schools', 'uid-123'])
})

test('apiResponse maps Firestore Admin gRPC errors to actionable 503 responses without internal leaks', async () => {
  const cases = [
    { raw: { code: 7, details: 'internal secret stack' }, expectedCode: 'permission-denied' },
    { raw: { code: 'permission-denied' }, expectedCode: 'permission-denied' },
    { raw: { code: 9, details: 'https://console.firebase.google.com/...' }, expectedCode: 'failed-precondition' },
    { raw: { code: 'failed-precondition' }, expectedCode: 'failed-precondition' },
    { raw: { code: 5 }, expectedCode: 'not-found' },
    { raw: { code: 'not-found' }, expectedCode: 'not-found' },
    { raw: { code: 14 }, expectedCode: 'unavailable' },
    { raw: { code: 4 }, expectedCode: 'unavailable' },
  ]

  for (const testCase of cases) {
    const response = await apiResponse(async () => {
      throw testCase.raw
    })
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const body = await response.json()
    assert.equal(body.error.code, testCase.expectedCode)
    assert.equal(typeof body.error.message, 'string')
    assert.ok(body.error.message.length > 0)
    assert.doesNotMatch(body.error.message, /internal secret stack/i)
  }
})

test('sanitizeFirebaseConfigValue strips quotes, escaped newlines, whitespace, and stringified null/undefined', () => {
  assert.equal(sanitizeFirebaseConfigValue('  "AIzaSyTestKey123\\n"  '), 'AIzaSyTestKey123')
  assert.equal(sanitizeFirebaseConfigValue(" 'eduverse.firebaseapp.com' "), 'eduverse.firebaseapp.com')
  assert.equal(sanitizeFirebaseConfigValue('undefined'), undefined)
  assert.equal(sanitizeFirebaseConfigValue('"null"'), undefined)
  assert.equal(sanitizeFirebaseConfigValue('   '), undefined)
})

test('Google sign-in redirect fallback triggers only outside embedded iframes for popup-blocked errors', () => {
  assert.equal(isPopupBlockedErrorCode('auth/popup-blocked'), true)
  assert.equal(isPopupBlockedErrorCode('auth/operation-not-supported-in-this-environment'), true)
  assert.equal(isPopupBlockedErrorCode('auth/popup-closed-by-user'), false)
  assert.equal(shouldFallbackToRedirectSignIn('auth/popup-blocked', false), true)
  assert.equal(shouldFallbackToRedirectSignIn('auth/popup-blocked', true), false)
  assert.equal(shouldFallbackToRedirectSignIn('auth/unauthorized-domain', false), false)
})


