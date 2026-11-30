import { requireVerifiedUser } from '@/lib/server/eduverse-auth'
import { apiResponse } from '@/lib/server/eduverse-http'
import { acceptOwnerInvitation } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ schoolId: string; invitationId: string }> }

export async function POST(request: Request, context: RouteContext) {
  return apiResponse(async () => {
    const user = await requireVerifiedUser(request)
    const { schoolId, invitationId } = await context.params
    return acceptOwnerInvitation(user, schoolId, invitationId)
  })
}
