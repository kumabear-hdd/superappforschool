export function sanitizeFirebaseConfigValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined

  const unquoted = trimmed
    .replace(/^["']+|["']+$/g, '')
    .replace(/(?:\\r|\\n)+$/g, '')
    .replace(/\s+/g, '')
    .trim()

  if (!unquoted) return undefined
  const lower = unquoted.toLowerCase()
  if (lower === 'undefined' || lower === 'null') return undefined
  return unquoted
}

export function isPopupBlockedErrorCode(errorCode: string): boolean {
  return errorCode === 'auth/popup-blocked' || errorCode === 'auth/operation-not-supported-in-this-environment'
}

export function shouldFallbackToRedirectSignIn(errorCode: string, isEmbeddedIframe: boolean): boolean {
  return !isEmbeddedIframe && isPopupBlockedErrorCode(errorCode)
}
