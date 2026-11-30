import { requirePlatformAdmin } from '@/lib/server/eduverse-auth'
import { EduverseApiError, apiResponse, readJsonObject } from '@/lib/server/eduverse-http'
import { approveSchoolApplication, rejectSchoolApplication } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ applicationId: string }> }

export async function POST(request: Request, context: RouteContext) {
  return apiResponse(async () => {
    const user = await requirePlatformAdmin(request)
    const { applicationId } = await context.params
    const input = await readJsonObject(request)
    if (input.decision !== 'approve' && input.decision !== 'reject') {
      throw new EduverseApiError('invalid-argument', 'Keputusan pengajuan tidak valid.', 400)
    }
    return input.decision === 'approve'
      ? approveSchoolApplication(user, applicationId, input.notes)
      : rejectSchoolApplication(user, applicationId, input.notes)
  })
}
