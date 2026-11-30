import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apiResponse, EduverseApiError } from '../lib/server/eduverse-http.ts'
import { hasSchoolPermission, isPlatformAdminRecord, parseBearerToken } from '../lib/server/eduverse-policy.ts'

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
