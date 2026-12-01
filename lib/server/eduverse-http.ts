export class EduverseApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'EduverseApiError'
    this.code = code
    this.status = status
  }
}

const noStoreHeaders = { 'Cache-Control': 'no-store' }

function mapFirestoreBackendError(error: unknown): EduverseApiError | null {
  if (!error || typeof error !== 'object' || !('code' in error)) return null
  const code = (error as { code?: unknown }).code
  if (code === 7 || code === 'permission-denied') {
    return new EduverseApiError('permission-denied', 'Layanan server tidak memiliki izin membaca Cloud Firestore. Periksa hak akses IAM service account Firebase Admin.', 503)
  }
  if (code === 9 || code === 'failed-precondition') {
    return new EduverseApiError('failed-precondition', 'Indeks atau prasyarat Cloud Firestore belum siap. Deploy firestore.indexes.json dan tunggu indeks aktif.', 503)
  }
  if (code === 5 || code === 'not-found') {
    return new EduverseApiError('not-found', 'Database Cloud Firestore tidak ditemukan pada proyek Firebase yang dikonfigurasi.', 503)
  }
  if (code === 14 || code === 'unavailable' || code === 4 || code === 'deadline-exceeded') {
    return new EduverseApiError('unavailable', 'Cloud Firestore sedang tidak tersedia atau melebihi batas waktu. Coba lagi.', 503)
  }
  return null
}

export async function apiResponse<T>(operation: () => Promise<T>): Promise<Response> {
  try {
    return Response.json(await operation(), { headers: noStoreHeaders })
  } catch (error) {
    if (error instanceof EduverseApiError) {
      return Response.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status, headers: noStoreHeaders },
      )
    }

    const mappedBackendError = mapFirestoreBackendError(error)
    if (mappedBackendError) {
      console.error('[eduverse-api] Backend Firestore error:', mappedBackendError.code)
      return Response.json(
        { error: { code: mappedBackendError.code, message: mappedBackendError.message } },
        { status: mappedBackendError.status, headers: noStoreHeaders },
      )
    }

    if (error instanceof SyntaxError) {
      return Response.json(
        { error: { code: 'invalid-argument', message: 'Data permintaan tidak valid.' } },
        { status: 400, headers: noStoreHeaders },
      )
    }

    console.error('[eduverse-api] Unhandled request error:', error instanceof Error ? error.name : 'unknown')
    return Response.json(
      { error: { code: 'internal', message: 'Terjadi kesalahan pada server.' } },
      { status: 500, headers: noStoreHeaders },
    )
  }
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw new EduverseApiError('unsupported-media-type', 'Gunakan format JSON untuk mengirim data.', 415)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    throw new EduverseApiError('invalid-argument', 'Data permintaan tidak valid.', 400)
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new EduverseApiError('invalid-argument', 'Data formulir tidak valid.', 400)
  }

  return body as Record<string, unknown>
}
