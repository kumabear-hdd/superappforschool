type PolicyRecord = Record<string, unknown>

export function parseBearerToken(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+([^\s]+)$/i.exec(header.trim())
  return match?.[1] ?? null
}

export function hasSchoolPermission(member: unknown, uid: string, permission: string): boolean {
  if (!member || typeof member !== 'object' || Array.isArray(member)) return false
  const record = member as PolicyRecord
  return record.uid === uid
    && record.status === 'active'
    && Array.isArray(record.permissions)
    && record.permissions.includes(permission)
}

export function isPlatformAdminRecord(platformUser: unknown): boolean {
  if (!platformUser || typeof platformUser !== 'object' || Array.isArray(platformUser)) return false
  const record = platformUser as PolicyRecord
  return record.status === 'active' && record.role === 'super_admin'
}

export function hasVerifiedEmail(emailVerified: unknown): boolean {
  return emailVerified === true
}

export function isActiveSchoolRecord(school: unknown): boolean {
  if (!school || typeof school !== 'object' || Array.isArray(school)) return false
  const record = school as PolicyRecord
  return record.status === 'active'
}
