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
