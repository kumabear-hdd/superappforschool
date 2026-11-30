import { requireVerifiedUser } from '@/lib/server/eduverse-auth'
import { apiResponse, readJsonObject } from '@/lib/server/eduverse-http'
import { createSchoolApplication } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  return apiResponse(async () => {
    const user = await requireVerifiedUser(request)
    const input = await readJsonObject(request)
    return createSchoolApplication(user, input)
  })
}
