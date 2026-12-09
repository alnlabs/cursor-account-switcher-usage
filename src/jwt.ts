export function jwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const parsed = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as unknown
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

export function tokenExpired(token: string, skewSeconds = 120): boolean {
  const exp = jwtPayload(token)?.exp
  if (typeof exp !== 'number' || !Number.isFinite(exp)) return false
  return exp * 1000 <= Date.now() + skewSeconds * 1000
}

export function sessionCookie(accessToken: string): string | null {
  const sub = jwtPayload(accessToken)?.sub
  if (typeof sub !== 'string' || !sub.trim()) return null
  const pieces = sub.split('|')
  const userId = (pieces.length > 1 ? pieces[1] : pieces[0])?.trim()
  if (!userId) return null
  return `WorkosCursorSessionToken=${userId}%3A%3A${accessToken}`
}

export function emailFromToken(token: string): string | null {
  const email = jwtPayload(token)?.email
  if (typeof email !== 'string') return null
  const trimmed = email.trim()
  return trimmed.includes('@') ? trimmed : null
}

export function accountIdFromAuth(auth: Record<string, string>): string {
  const payload = jwtPayload(auth['cursorAuth/accessToken'] || '')
  const sub = typeof payload?.sub === 'string' ? payload.sub.trim() : ''
  const email = (auth['cursorAuth/cachedEmail'] || '').trim().toLowerCase()
  const raw = sub || email
  if (!raw) throw new Error('Cursor is signed in, but the login has no account id to save.')
  return raw.replace(/[^a-zA-Z0-9._-]+/g, '_')
}
