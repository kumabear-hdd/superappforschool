import { requireVerifiedUser } from '@/lib/server/eduverse-auth'
import { apiResponse } from '@/lib/server/eduverse-http'
import { getMySchools } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  return apiResponse(async () => getMySchools(await requireVerifiedUser(request)))
}
