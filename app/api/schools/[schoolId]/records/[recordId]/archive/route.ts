import { requireVerifiedUser } from '@/lib/server/eduverse-auth'
import { apiResponse, readJsonObject } from '@/lib/server/eduverse-http'
import { archiveSchoolRecord } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ schoolId: string; recordId: string }> }

export async function POST(request: Request, context: RouteContext) {
  return apiResponse(async () => {
    const user = await requireVerifiedUser(request)
    const { schoolId, recordId } = await context.params
    const input = await readJsonObject(request)
    return archiveSchoolRecord(user, { ...input, schoolId, recordId })
  })
}
