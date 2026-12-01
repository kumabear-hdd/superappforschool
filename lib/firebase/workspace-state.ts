export function getWorkspacesSwrKey(
  uid: string | null | undefined,
  emailVerified: boolean,
): readonly ['my-schools', string] | null {
  const normalizedUid = uid?.trim()
  if (!normalizedUid || !emailVerified) return null
  return ['my-schools', normalizedUid] as const
}
