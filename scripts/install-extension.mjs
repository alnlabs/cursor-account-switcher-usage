import { existsSync, lstatSync, mkdirSync, readlinkSync, rmSync, symlinkSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const extensionsDir = path.join(os.homedir(), '.cursor', 'extensions')
const target = path.join(extensionsDir, 'local.cursor-account-switcher-0.1.0')

mkdirSync(extensionsDir, { recursive: true })

if (existsSync(target)) {
  const current = lstatSync(target)
  if (current.isSymbolicLink() && readlinkSync(target) === root) {
    console.log(`Already installed at ${target}`)
    process.exit(0)
  }
  rmSync(target, { recursive: true, force: true })
}

symlinkSync(root, target, 'dir')
console.log(`Linked ${target}`)
console.log('Reload Cursor to load the Account Desk extension.')
