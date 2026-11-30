import { requireAuthenticatedUser } from '@/lib/server/eduverse-auth'
import { apiResponse } from '@/lib/server/eduverse-http'
import { getSchoolDashboard } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ schoolId: string }> }

export async function GET(request: Request, context: RouteContext) {
  return apiResponse(async () => {
    const user = await requireAuthenticatedUser(request)
    const { schoolId } = await context.params
    return getSchoolDashboard(user, schoolId)
  })
}
