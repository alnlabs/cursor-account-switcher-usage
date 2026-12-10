import { spawnSync } from 'node:child_process'

export function rememberKeychain(auth: Record<string, string>): void {
  if (process.platform !== 'darwin') return
  const items: Array<[string, string | undefined]> = [
    ['cursor-access-token', auth['cursorAuth/accessToken']],
    ['cursor-refresh-token', auth['cursorAuth/refreshToken']],
  ]
  for (const [service, secret] of items) {
    if (!secret) continue
    // -w with no value reads the password from stdin, so it never appears in the process list.
    spawnSync('security', ['add-generic-password', '-U', '-s', service, '-a', 'cursor-user', '-w'], {
      input: secret,
      encoding: 'utf8',
      timeout: 10000,
    })
  }
}
