#!/usr/bin/env node
/**
 * Applies a pending account switch after Cursor has fully quit.
 * Cursor keeps login in memory and flushes state.vscdb on exit, so the
 * database is updated only once that process is gone, then Cursor is reopened.
 */
const { spawn, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { cursorStateDbPath, readCursorAuth, storeHome, writeCursorAuth } = require('./cursor-db.cjs')

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function log(message) {
  const home = storeHome()
  fs.mkdirSync(home, { recursive: true, mode: 0o700 })
  fs.appendFileSync(path.join(home, 'switch.log'), `${new Date().toISOString()} ${message}\n`)
}

function writeResult(result) {
  const home = storeHome()
  fs.mkdirSync(home, { recursive: true, mode: 0o700 })
  fs.writeFileSync(path.join(home, 'last-switch.json'), `${JSON.stringify(result, null, 2)}\n`, { mode: 0o600 })
}

function cursorRunning() {
  if (process.platform === 'darwin') {
    const result = spawnSync('pgrep', ['-x', 'Cursor'], { encoding: 'utf8' })
    return result.status === 0 && Boolean((result.stdout || '').trim())
  }
  if (process.platform === 'win32') {
    const result = spawnSync('tasklist', ['/FI', 'IMAGENAME eq Cursor.exe', '/NH'], { encoding: 'utf8' })
    return (result.stdout || '').toLowerCase().includes('cursor.exe')
  }
  const result = spawnSync('pgrep', ['-x', 'cursor'], { encoding: 'utf8' })
  return result.status === 0 && Boolean((result.stdout || '').trim())
}

function quitCursor() {
  if (process.platform === 'darwin') {
    spawnSync('osascript', ['-e', 'tell application "Cursor" to quit'], { timeout: 15000 })
    return
  }
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/IM', 'Cursor.exe'], { timeout: 15000 })
    return
  }
  spawnSync('pkill', ['-x', 'cursor'], { timeout: 15000 })
}

function relaunchCursor() {
  if (process.platform === 'darwin') {
    const child = spawn('open', ['-a', 'Cursor'], { detached: true, stdio: 'ignore' })
    child.unref()
    return
  }
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || ''
    const exe = path.join(local, 'Programs', 'cursor', 'Cursor.exe')
    const command = fs.existsSync(exe) ? exe : 'cursor'
    const child = spawn(command, [], { detached: true, stdio: 'ignore' })
    child.unref()
    return
  }
  const child = spawn('cursor', [], { detached: true, stdio: 'ignore' })
  child.unref()
}

function waitUntilQuit(timeoutMs) {
  const started = Date.now()
  while (cursorRunning()) {
    if (Date.now() - started > timeoutMs) return false
    sleep(400)
  }
  sleep(700)
  return true
}

function backupAuth(auth) {
  const dir = path.join(storeHome(), 'backups')
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  fs.writeFileSync(path.join(dir, `${stamp}.json`), `${JSON.stringify(auth)}\n`, { mode: 0o600 })
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
  for (const stale of files.slice(0, Math.max(0, files.length - 8))) {
    fs.rmSync(path.join(dir, stale), { force: true })
  }
}

function updateKeychain(auth) {
  if (process.platform !== 'darwin') return
  const access = auth['cursorAuth/accessToken']
  const refresh = auth['cursorAuth/refreshToken']
  const items = [
    ['cursor-access-token', access],
    ['cursor-refresh-token', refresh],
  ]
  for (const [service, secret] of items) {
    if (!secret) continue
    const result = spawnSync(
      'security',
      ['add-generic-password', '-U', '-s', service, '-a', 'cursor-user', '-w', secret],
      { encoding: 'utf8', timeout: 10000 },
    )
    if (result.status !== 0) {
      log(`keychain update failed for ${service}`)
    }
  }
}

function markActive(accountId) {
  const accountsPath = path.join(storeHome(), 'accounts.json')
  if (!fs.existsSync(accountsPath)) return
  const accounts = JSON.parse(fs.readFileSync(accountsPath, 'utf8'))
  if (!Array.isArray(accounts)) return
  const now = new Date().toISOString()
  for (const account of accounts) {
    if (account.id === accountId) account.lastSwitchedAt = now
  }
  fs.writeFileSync(accountsPath, `${JSON.stringify(accounts, null, 2)}\n`, { mode: 0o600 })
}

function main() {
  const home = storeHome()
  const pendingPath = path.join(home, 'pending-switch.json')
  const readyPath = path.join(home, 'switch-ready')
  fs.mkdirSync(home, { recursive: true, mode: 0o700 })
  fs.writeFileSync(readyPath, `${Date.now()}\n`)

  if (!fs.existsSync(pendingPath)) {
    writeResult({
      ok: false,
      accountId: null,
      email: null,
      message: 'No account switch was waiting to be applied.',
      finishedAt: new Date().toISOString(),
    })
    return
  }

  const pending = JSON.parse(fs.readFileSync(pendingPath, 'utf8'))
  const secretPath = path.join(home, 'secrets', `${pending.accountId}.json`)
  log(`switch start account=${pending.accountId} mode=${pending.mode}`)

  try {
    if (pending.mode === 'quit-then-apply') quitCursor()
    const stopped = waitUntilQuit(45000)
    if (!stopped) {
      writeResult({
        ok: false,
        accountId: pending.accountId,
        email: null,
        message: 'Cursor is still open, so the login was left unchanged. Save your work, quit Cursor, and try the switch again.',
        finishedAt: new Date().toISOString(),
      })
      log('switch aborted because Cursor stayed open')
      return
    }

    const secret = JSON.parse(fs.readFileSync(secretPath, 'utf8'))
    const dbPath = cursorStateDbPath()
    try {
      backupAuth(readCursorAuth(dbPath))
    } catch (error) {
      log(`backup skipped: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
    writeCursorAuth(dbPath, secret.auth, 'replace')
    try {
      updateKeychain(secret.auth)
    } catch (error) {
      log(`keychain skipped: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
    markActive(pending.accountId)
    fs.rmSync(pendingPath, { force: true })
    const email = secret.auth['cursorAuth/cachedEmail'] || null
    writeResult({
      ok: true,
      accountId: pending.accountId,
      email,
      message: email ? `Switched to ${email}. Cursor is reopening.` : 'Switched accounts. Cursor is reopening.',
      finishedAt: new Date().toISOString(),
    })
    log(`switch applied email=${email || 'unknown'}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The account switch failed.'
    writeResult({
      ok: false,
      accountId: pending.accountId,
      email: null,
      message,
      finishedAt: new Date().toISOString(),
    })
    log(`switch failed: ${message}`)
  } finally {
    fs.rmSync(readyPath, { force: true })
    if (!cursorRunning()) relaunchCursor()
  }
}

main()
