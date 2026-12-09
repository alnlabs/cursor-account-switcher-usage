import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const publisher = typeof pkg.publisher === 'string' ? pkg.publisher : 'local'
const name = typeof pkg.name === 'string' ? pkg.name : 'cursor-account-switcher'
const version = typeof pkg.version === 'string' ? pkg.version : '0.0.0'
const id = `${publisher}.${name}-${version}`
const extensionsDir = path.join(os.homedir(), '.cursor', 'extensions')
const target = path.join(extensionsDir, id)
const prefix = `${publisher}.${name}-`

mkdirSync(extensionsDir, { recursive: true })

for (const entry of readdirSync(extensionsDir)) {
  if (!entry.startsWith(prefix) || entry === id) continue
  const candidate = path.join(extensionsDir, entry)
  const stat = lstatSync(candidate)
  const linkedHere = stat.isSymbolicLink() && readlinkSync(candidate) === root
  if (!linkedHere && !stat.isDirectory()) continue
  rmSync(candidate, { recursive: true, force: true })
  console.log(`Removed previous install ${candidate}`)
}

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
console.log('Reload Cursor, then open Cursor Account Switcher and Usage from the status bar.')
