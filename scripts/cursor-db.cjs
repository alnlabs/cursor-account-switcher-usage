const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

function storeHome() {
  return process.env.CURSOR_ACCOUNTS_HOME || path.join(os.homedir(), '.cursor-account-switcher')
}

function cursorStateDbPath() {
  if (process.env.CURSOR_STATE_DB) return process.env.CURSOR_STATE_DB
  const home = os.homedir()
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'Cursor', 'User', 'globalStorage', 'state.vscdb')
  }
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
    return path.join(appData, 'Cursor', 'User', 'globalStorage', 'state.vscdb')
  }
  const config = process.env.XDG_CONFIG_HOME || path.join(home, '.config')
  return path.join(config, 'Cursor', 'User', 'globalStorage', 'state.vscdb')
}

function pythonCommand() {
  const candidates =
    process.platform === 'win32'
      ? ['python', 'python3', 'py']
      : ['/usr/bin/python3', 'python3', 'python']
  for (const command of candidates) {
    const result = spawnSync(command, ['-c', 'import sqlite3'], { encoding: 'utf8' })
    if (result.status === 0) return command
  }
  throw new Error('Python with sqlite3 is required to read Cursor account data, and it was not found.')
}

const READ_SCRIPT = `
import json, sqlite3, sys
db = sys.argv[1]
conn = sqlite3.connect(db, timeout=8)
conn.execute("PRAGMA busy_timeout=8000")
rows = conn.execute("SELECT key, value FROM ItemTable WHERE key LIKE 'cursorAuth/%'").fetchall()
out = {}
for key, value in rows:
    if isinstance(value, bytes):
        value = value.decode("utf-8")
    out[str(key)] = "" if value is None else str(value)
print(json.dumps(out))
`

const WRITE_SCRIPT = `
import json, sqlite3, sys
db = sys.argv[1]
mode = sys.argv[2]
payload = json.load(sys.stdin)
conn = sqlite3.connect(db, timeout=8)
conn.execute("PRAGMA busy_timeout=8000")
conn.execute("CREATE TABLE IF NOT EXISTS ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value TEXT)")
conn.execute("BEGIN IMMEDIATE")
if mode == "replace":
    conn.execute("DELETE FROM ItemTable WHERE key LIKE 'cursorAuth/%'")
for key, value in payload.items():
    if not str(key).startswith("cursorAuth/"):
        continue
    conn.execute("INSERT OR REPLACE INTO ItemTable(key, value) VALUES(?, ?)", (str(key), str(value)))
conn.commit()
try:
    conn.execute("PRAGMA wal_checkpoint(PASSIVE)")
except sqlite3.Error:
    pass
print("ok")
`

function runPython(script, args, stdin) {
  const command = pythonCommand()
  const result = spawnSync(command, ['-c', script, ...args], {
    encoding: 'utf8',
    input: stdin,
    timeout: 20000,
    maxBuffer: 12 * 1024 * 1024,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || 'Cursor database command failed').trim()
    throw new Error(detail.split('\n').slice(-3).join('\n'))
  }
  return result.stdout
}

function readCursorAuth(dbPath = cursorStateDbPath()) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Cursor state database was not found at ${dbPath}`)
  }
  const stdout = runPython(READ_SCRIPT, [dbPath])
  return JSON.parse(stdout)
}

function writeCursorAuth(dbPath, auth, mode = 'replace') {
  const parent = path.dirname(dbPath)
  fs.mkdirSync(parent, { recursive: true })
  const payload = {}
  for (const [key, value] of Object.entries(auth || {})) {
    if (key.startsWith('cursorAuth/') && typeof value === 'string') payload[key] = value
  }
  if (Object.keys(payload).length === 0) {
    throw new Error('Refusing to write an empty Cursor login.')
  }
  runPython(WRITE_SCRIPT, [dbPath, mode], JSON.stringify(payload))
}

function resolveNodeBinary() {
  const saved = path.join(storeHome(), 'node-path')
  const candidates = []
  if (process.env.CURSOR_ACCOUNTS_NODE) candidates.push(process.env.CURSOR_ACCOUNTS_NODE)
  if (fs.existsSync(saved)) candidates.push(fs.readFileSync(saved, 'utf8').trim())
  candidates.push(
    '/opt/homebrew/bin/node',
    '/usr/local/bin/node',
  )
  const nvmRoot = path.join(os.homedir(), '.nvm', 'versions', 'node')
  if (fs.existsSync(nvmRoot)) {
    const versions = fs.readdirSync(nvmRoot).sort()
    for (const version of versions.reverse()) {
      candidates.push(path.join(nvmRoot, version, 'bin', 'node'))
    }
  }
  const shell = process.env.SHELL || '/bin/zsh'
  const which = spawnSync(shell, ['-lc', 'command -v node'], { encoding: 'utf8', timeout: 8000 })
  const fromShell = (which.stdout || '').trim().split('\n').filter(Boolean).pop()
  if (fromShell) candidates.push(fromShell)

  for (const candidate of candidates) {
    if (!candidate || candidate.includes('Cursor.app')) continue
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

function rememberNodeBinary(binary) {
  if (!binary) return
  fs.mkdirSync(storeHome(), { recursive: true, mode: 0o700 })
  fs.writeFileSync(path.join(storeHome(), 'node-path'), `${binary}\n`, { mode: 0o600 })
}

module.exports = {
  storeHome,
  cursorStateDbPath,
  readCursorAuth,
  writeCursorAuth,
  resolveNodeBinary,
  rememberNodeBinary,
}
