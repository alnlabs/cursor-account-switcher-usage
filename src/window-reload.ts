import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { storeHome } from './paths.ts'

export interface ReloadRequest {
  id: string
  at: string
}

let seenId: string | null = null

export function reloadRequestFile(): string {
  return path.join(storeHome(), 'reload-windows.json')
}

export function noteSeenReload(id: string | null): void {
  seenId = id
}

export function shouldReloadWindow(seen: string | null, request: ReloadRequest | null): boolean {
  if (!request?.id) return false
  return request.id !== seen
}

export function readReloadRequest(file = reloadRequestFile()): ReloadRequest | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as { id?: unknown; at?: unknown }
    if (typeof parsed.id !== 'string' || !parsed.id.trim()) return null
    return { id: parsed.id, at: typeof parsed.at === 'string' ? parsed.at : '' }
  } catch {
    return null
  }
}

export function writeReloadRequest(id: string, file = reloadRequestFile()): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, `${JSON.stringify({ id, at: new Date().toISOString() }, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(temp, file)
}

export function takeReloadRequest(file = reloadRequestFile()): ReloadRequest | null {
  const request = readReloadRequest(file)
  if (!shouldReloadWindow(seenId, request) || !request) return null
  seenId = request.id
  return request
}

export function publishReloadRequest(file = reloadRequestFile()): string {
  const id = randomBytes(8).toString('hex')
  writeReloadRequest(id, file)
  seenId = id
  return id
}

export function watchOtherWindows(reload: () => void, intervalMs = 400): { dispose: () => void } {
  seenId = readReloadRequest()?.id ?? null
  const timer = setInterval(() => {
    if (takeReloadRequest()) reload()
  }, intervalMs)
  return { dispose: () => clearInterval(timer) }
}
