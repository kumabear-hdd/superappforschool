import { requireVerifiedUser } from '@/lib/server/eduverse-auth'
import { apiResponse, readJsonObject } from '@/lib/server/eduverse-http'
import { createSchoolRecord } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ schoolId: string }> }

export async function POST(request: Request, context: RouteContext) {
  return apiResponse(async () => {
    const user = await requireVerifiedUser(request)
    const { schoolId } = await context.params
    const input = await readJsonObject(request)
    return createSchoolRecord(user, { ...input, schoolId })
  })
}
