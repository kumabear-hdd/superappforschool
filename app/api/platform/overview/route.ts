import { requirePlatformAdmin } from '@/lib/server/eduverse-auth'
import { apiResponse } from '@/lib/server/eduverse-http'
import { getPlatformOverview } from '@/lib/server/eduverse-operations'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  return apiResponse(async () => {
    await requirePlatformAdmin(request)
    return getPlatformOverview()
  })
}
