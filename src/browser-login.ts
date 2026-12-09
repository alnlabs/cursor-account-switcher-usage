import { createHash, randomBytes, randomUUID } from 'node:crypto'

const LOGIN_URL = 'https://cursor.com/loginDeepControl'
const POLL_URL = 'https://api2.cursor.sh/auth/poll'

export interface WebSession {
  accessToken: string
  refreshToken: string
}

export function createLoginLink(): { url: string; uuid: string; verifier: string } {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const uuid = randomUUID()
  const url = `${LOGIN_URL}?challenge=${encodeURIComponent(challenge)}&uuid=${encodeURIComponent(uuid)}&mode=login&supportsSelectedTeamLogin=true`
  return { url, uuid, verifier }
}

export async function receiveWebLogin(
  open: (url: string) => Promise<void>,
  signal: AbortSignal,
): Promise<WebSession> {
  const link = createLoginLink()
  await open(link.url)
  while (!signal.aborted) {
    const session = await pollOnce(link.uuid, link.verifier, signal)
    if (session) return session
    await delay(500, signal)
  }
  throw abortError(signal)
}

async function pollOnce(uuid: string, verifier: string, signal: AbortSignal): Promise<WebSession | null> {
  let response: Response
  try {
    response = await fetch(`${POLL_URL}?uuid=${encodeURIComponent(uuid)}&verifier=${encodeURIComponent(verifier)}`, {
      signal,
      headers: { 'x-cursor-client-type': 'ide' },
    })
  } catch {
    if (signal.aborted) throw abortError(signal)
    return null
  }
  if (response.status === 404 || response.status === 204) return null
  if (!response.ok) return null
  let data: unknown
  try {
    data = await response.json()
  } catch {
    return null
  }
  if (typeof data !== 'object' || data === null) return null
  const record = data as Record<string, unknown>
  const accessToken = stringField(record, 'accessToken') || stringField(record, 'access_token')
  const refreshToken = stringField(record, 'refreshToken') || stringField(record, 'refresh_token')
  if (!accessToken || !refreshToken) return null
  return { accessToken, refreshToken }
}

function stringField(record: Record<string, unknown>, key: string): string {
  const value = record[key]
  return typeof value === 'string' ? value : ''
}

function abortError(signal: AbortSignal): Error {
  const reason = signal.reason
  if (reason instanceof Error && reason.name === 'TimeoutError') {
    return new Error('The browser did not send the login back. Confirm the account in the browser, then choose Add account again.')
  }
  return new Error('Adding the web login was cancelled.')
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(abortError(signal))
      },
      { once: true },
    )
  })
}
