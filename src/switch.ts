import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { rememberNodeBinary, resolveNodeBinary } from '../scripts/cursor-db.cjs'
import { pendingSwitchFile, storeHome, switchReadyFile } from './paths.ts'
import { readAccountRecords } from './store.ts'
import type { SwitchMode } from './types.ts'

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

export function switchInProgress(): boolean {
  return fs.existsSync(pendingSwitchFile()) && fs.existsSync(switchReadyFile())
}

export function beginSwitch(accountId: string, mode: SwitchMode, helperPath: string): void {
  const account = readAccountRecords().find((item) => item.id === accountId)
  if (!account) throw new Error('That account is not saved.')
  if (!fs.existsSync(helperPath)) throw new Error('The account switch helper is missing. Rebuild the extension.')
  if (switchInProgress()) throw new Error('An account switch is already in progress.')

  const nodeBinary = resolveNodeBinary()
  if (!nodeBinary) {
    throw new Error('Node.js was not found. Install Node 22 or newer, or set CURSOR_ACCOUNTS_NODE to the node binary.')
  }
  rememberNodeBinary(nodeBinary)
  fs.mkdirSync(storeHome(), { recursive: true, mode: 0o700 })
  try {
    fs.chmodSync(storeHome(), 0o700)
  } catch {
    // The store directory already exists. A private mode is best-effort.
  }
  fs.rmSync(switchReadyFile(), { force: true })
  const pending = pendingSwitchFile()
  fs.writeFileSync(
    pending,
    `${JSON.stringify({ accountId, mode, startedAt: new Date().toISOString() }, null, 2)}\n`,
    { mode: 0o600 },
  )
  try {
    fs.chmodSync(pending, 0o600)
  } catch {
    // The pending switch file is already written.
  }

  const child = spawn(nodeBinary, [helperPath], {
    detached: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      CURSOR_ACCOUNTS_HOME: storeHome(),
      PATH: ['/usr/bin', '/bin', '/usr/sbin', '/sbin', '/opt/homebrew/bin', '/usr/local/bin', process.env.PATH || ''].join(
        ':',
      ),
    },
  })
  child.unref()

  const started = Date.now()
  while (Date.now() - started < 4000) {
    if (fs.existsSync(switchReadyFile())) return
    spawnSync('sleep', ['0.1'])
  }
  fs.rmSync(pendingSwitchFile(), { force: true })
  throw new Error('The switch helper did not start. Cursor was left on the current account.')
}
