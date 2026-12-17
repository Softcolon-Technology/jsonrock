export function safeReturnBackUrl(value: unknown): string {
  const candidate = Array.isArray(value) ? value[0] : value
  if (
    typeof candidate !== 'string' ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(candidate) ||
    /^\/sign-in(?:[/?#]|$)/.test(candidate)
  )
    return '/workspace'
  return candidate
}

export function buildSignInUrl(returnBackUrl: string): string {
  return `/sign-in?redirect_url=${encodeURIComponent(safeReturnBackUrl(returnBackUrl))}`
}
