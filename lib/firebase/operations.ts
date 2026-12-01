import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { getFirebaseServices } from './client'

export type SchoolMembership = {
  schoolId: string
  schoolName: string
  roleId: string
  permissions: string[]
  primaryColor?: string
}

export type WorkspaceInvitation = { invitationId: string; schoolId: string; schoolName: string; email: string; roleId: string }
type CallableResult<T> = { data: T }

function requireServices() {
  const services = getFirebaseServices()
  if (!services) throw new Error('Firebase belum dikonfigurasi. Lengkapi variabel NEXT_PUBLIC_FIREBASE_* untuk menghubungkan proyek.')
  return services
}

const REQUEST_TIMEOUT_MS = 15_000

async function fetchWithTimeout(input: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      const timeoutError = new Error('Permintaan ke server melebihi batas waktu. Periksa koneksi dan konfigurasi Firebase server, lalu coba lagi.') as Error & { code?: string; status?: number }
      timeoutError.code = 'deadline-exceeded'
      timeoutError.status = 504
      throw timeoutError
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

async function apiRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const services = requireServices()
  await services.auth.authStateReady()
  const user = services.auth.currentUser
  if (!user) throw new Error('Masuk untuk melanjutkan.')

  const send = async (forceRefresh: boolean) => {
    const idToken = await user.getIdToken(forceRefresh)
    return fetchWithTimeout(path, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${idToken}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  }

  let response = await send(false)
  if (response.status === 401 || response.status === 412) {
    response = await send(true)
  }

  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const errorBody = payload && typeof payload === 'object' ? payload as { error?: { code?: unknown; message?: unknown } } : null
    const error = new Error(typeof errorBody?.error?.message === 'string' ? errorBody.error.message : 'Permintaan tidak dapat diproses.') as Error & { code?: string; status?: number }
    if (typeof errorBody?.error?.code === 'string') error.code = errorBody.error.code
    error.status = response.status
    throw error
  }

  return payload as T
}

export async function getMySchools(): Promise<{ schools: SchoolMembership[]; invitations: WorkspaceInvitation[]; isPlatformAdmin: boolean }> {
  return apiRequest('/api/my-schools')
}

export async function acceptOwnerInvitation(input: { schoolId: string; invitationId: string }): Promise<CallableResult<{ schoolId: string; status: string }>> {
  const data = await apiRequest<{ schoolId: string; status: string }>(
    `/api/schools/${encodeURIComponent(input.schoolId)}/invitations/${encodeURIComponent(input.invitationId)}/accept`,
    'POST',
  )
  return { data }
}

export async function getDashboardSummary(schoolId: string) {
  return apiRequest<{ metrics: { key: string; label: string; value: number }[]; announcements: Record<string, unknown>[] }>(
    `/api/schools/${encodeURIComponent(schoolId)}/dashboard`,
  )
}

export async function listSchoolRecords(schoolId: string, collectionName: string) {
  const { db } = requireServices()
  const recordsQuery = query(collection(db, 'schools', schoolId, collectionName), orderBy('createdAt', 'desc'), limit(50))
  const snapshot = await getDocs(recordsQuery)
  return snapshot.docs.map((record) => ({ id: record.id, ...record.data() }))
}

export async function createSchoolRecord(input: { schoolId: string; collection: string; data: Record<string, string> }): Promise<CallableResult<{ id: string }>> {
  const data = await apiRequest<{ id: string }>(
    `/api/schools/${encodeURIComponent(input.schoolId)}/records`,
    'POST',
    { collection: input.collection, data: input.data },
  )
  return { data }
}

export async function archiveSchoolRecord(input: { schoolId: string; collection: string; recordId: string; reason: string }): Promise<CallableResult<{ status: string }>> {
  const data = await apiRequest<{ status: string }>(
    `/api/schools/${encodeURIComponent(input.schoolId)}/records/${encodeURIComponent(input.recordId)}/archive`,
    'POST',
    { collection: input.collection, reason: input.reason },
  )
  return { data }
}

export async function submitSchoolApplication(input: Record<string, string>): Promise<CallableResult<{ applicationId: string; status: string }>> {
  const data = await apiRequest<{ applicationId: string; status: string }>('/api/school-applications', 'POST', input)
  return { data }
}

export async function listPlatformOverview() {
  return apiRequest<{ totals: { schools: number; pending: number; active: number }; applications: Record<string, unknown>[] }>('/api/platform/overview')
}

export async function reviewSchoolApplication(input: { applicationId: string; decision: 'approve' | 'reject'; notes?: string }): Promise<CallableResult<Record<string, unknown>>> {
  const data = await apiRequest<Record<string, unknown>>(
    `/api/platform/applications/${encodeURIComponent(input.applicationId)}/decision`,
    'POST',
    { decision: input.decision, notes: input.notes ?? '' },
  )
  return { data }
}
