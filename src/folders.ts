import fs from 'node:fs'
import path from 'node:path'
import { storeHome } from './paths.ts'

export interface FolderSnooze {
  rememberedId: string
  currentId: string
}

export type FolderDecision =
  | { kind: 'quiet' }
  | { kind: 'remember'; accountId: string }
  | { kind: 'offer'; accountId: string }

interface FolderFile {
  folders: Record<string, string>
  snooze: Record<string, FolderSnooze>
}

function foldersPath(): string {
  return path.join(storeHome(), 'folders.json')
}

function emptyFile(): FolderFile {
  return { folders: {}, snooze: {} }
}

function readFile(): FolderFile {
  try {
    const parsed = JSON.parse(fs.readFileSync(foldersPath(), 'utf8')) as Partial<FolderFile>
    return {
      folders: parsed.folders && typeof parsed.folders === 'object' ? parsed.folders : {},
      snooze: parsed.snooze && typeof parsed.snooze === 'object' ? parsed.snooze : {},
    }
  } catch {
    return emptyFile()
  }
}

function writeFile(value: FolderFile): void {
  const file = foldersPath()
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(temporary, file)
}

export function readFolderAccount(folder: string): string | null {
  const id = readFile().folders[folder]
  return typeof id === 'string' && id.trim() ? id : null
}

export function writeFolderAccount(folder: string, accountId: string): void {
  const current = readFile()
  current.folders[folder] = accountId
  delete current.snooze[folder]
  writeFile(current)
}

export function readFolderSnooze(folder: string): FolderSnooze | null {
  const snooze = readFile().snooze[folder]
  if (!snooze || typeof snooze.rememberedId !== 'string' || typeof snooze.currentId !== 'string') return null
  return snooze
}

export function writeFolderSnooze(folder: string, snooze: FolderSnooze): void {
  const current = readFile()
  current.snooze[folder] = snooze
  writeFile(current)
}

export function signedInAccountId(
  accounts: readonly { id: string; active: boolean }[],
  liveId: string | null,
): string | null {
  const active = accounts.find((account) => account.active)
  if (active) return active.id
  if (liveId && accounts.some((account) => account.id === liveId)) return liveId
  return liveId
}

export function folderOffer(input: {
  folder: string | null
  rememberedId: string | null
  currentId: string | null
  snooze: FolderSnooze | null
  savedIds: readonly string[]
}): FolderDecision {
  if (!input.folder) return { kind: 'quiet' }
  const saved = new Set(input.savedIds)
  if (!input.rememberedId) {
    if (input.currentId && saved.has(input.currentId)) return { kind: 'remember', accountId: input.currentId }
    return { kind: 'quiet' }
  }
  if (!saved.has(input.rememberedId)) return { kind: 'quiet' }
  if (input.rememberedId === input.currentId) return { kind: 'quiet' }
  if (
    input.snooze &&
    input.snooze.rememberedId === input.rememberedId &&
    input.snooze.currentId === (input.currentId || '')
  ) {
    return { kind: 'quiet' }
  }
  return { kind: 'offer', accountId: input.rememberedId }
}
