import fs from 'node:fs'
import path from 'node:path'
import { cursorStateDbPath, readCursorAuth, writeCursorAuth } from '../scripts/cursor-db.cjs'
import { usageWithHistory } from './history.ts'
import { accountIdFromAuth } from './jwt.ts'
import { accountsFile, picksFile, secretFile, secretsDir, storeHome, usageDir, usageFile } from './paths.ts'
import type { AccountList, AccountRecord, CurrentSession, UsageSnapshot } from './types.ts'

interface SecretFile {
  auth: Record<string, string>
}

function restrict(file: string, mode: number): void {
  try {
    fs.chmodSync(file, mode)
  } catch {
    // The file is already written. A private mode is best-effort if the platform refuses chmod.
  }
}

function ensureStore(): void {
  for (const dir of [storeHome(), secretsDir(), usageDir()]) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
    restrict(dir, 0o700)
  }
}

function writeJson(file: string, value: unknown): void {
  const directory = path.dirname(file)
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  restrict(directory, 0o700)
  const temporary = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
  restrict(temporary, 0o600)
  fs.renameSync(temporary, file)
  restrict(file, 0o600)
}

function displayLabel(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim()
  return (trimmed || fallback).slice(0, 80)
}

function readJson<T>(file: string): T | null {
  if (!fs.existsSync(file)) return null
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch {
    throw new Error(`Could not read ${path.basename(file)}.`)
  }
}

function assertId(accountId: string): void {
  if (!/^[\w.-]+$/.test(accountId)) throw new Error('Invalid account id.')
}

export function readAccountRecords(): AccountRecord[] {
  const parsed = readJson<AccountRecord[]>(accountsFile())
  if (!parsed) return []
  if (!Array.isArray(parsed)) throw new Error('The saved account list is unreadable.')
  return parsed
}

function writeAccountRecords(accounts: AccountRecord[]): void {
  ensureStore()
  writeJson(accountsFile(), accounts)
}

export function readSecret(accountId: string): SecretFile | null {
  assertId(accountId)
  const parsed = readJson<SecretFile>(secretFile(accountId))
  if (!parsed || typeof parsed.auth !== 'object' || parsed.auth === null) return null
  return parsed
}

export function writeSecret(accountId: string, auth: Record<string, string>): void {
  assertId(accountId)
  ensureStore()
  writeJson(secretFile(accountId), { auth })
}

export function readUsage(accountId: string): UsageSnapshot | null {
  assertId(accountId)
  try {
    return readJson<UsageSnapshot>(usageFile(accountId))
  } catch {
    return null
  }
}

export function writeUsage(accountId: string, usage: UsageSnapshot): void {
  assertId(accountId)
  ensureStore()
  writeJson(usageFile(accountId), usage)
}

export function readCurrentAuth(): Record<string, string> | null {
  try {
    return readCursorAuth(cursorStateDbPath())
  } catch {
    return null
  }
}

export function sessionFromAuth(auth: Record<string, string> | null, readError: string | null): CurrentSession {
  const email = auth?.['cursorAuth/cachedEmail']?.trim() || null
  const token = auth?.['cursorAuth/accessToken'] || ''
  let accountId: string | null = null
  if (auth && email && token) {
    try {
      accountId = accountIdFromAuth(auth)
    } catch {
      accountId = null
    }
  }
  return {
    email,
    membershipType: auth?.['cursorAuth/stripeMembershipType'] || null,
    subscriptionStatus: auth?.['cursorAuth/stripeSubscriptionStatus'] || null,
    signUpType: auth?.['cursorAuth/cachedSignUpType'] || null,
    accountId,
    loggedIn: Boolean(email && token),
    readError,
  }
}

function decorateUsage(accountId: string, usage: UsageSnapshot | null): UsageSnapshot | null {
  if (!usage) return null
  const history = usageWithHistory(accountId, usage)
  return {
    ...usage,
    daily: history.daily,
    currentPeriodCents: history.currentPeriodCents,
    previousPeriodCents: history.previousPeriodCents,
  }
}

function withLivePlan(account: AccountRecord, auth: Record<string, string> | null): AccountRecord {
  const liveEmail = auth?.['cursorAuth/cachedEmail']?.trim().toLowerCase()
  if (!liveEmail || liveEmail !== account.email.toLowerCase()) return account
  return {
    ...account,
    membershipType: auth?.['cursorAuth/stripeMembershipType'] || account.membershipType,
    subscriptionStatus: auth?.['cursorAuth/stripeSubscriptionStatus'] || account.subscriptionStatus,
    signUpType: auth?.['cursorAuth/cachedSignUpType'] || account.signUpType,
  }
}

export function listAccounts(): AccountList {
  let auth: Record<string, string> | null = null
  let readError: string | null = null
  try {
    auth = readCursorAuth(cursorStateDbPath())
  } catch (error) {
    readError = error instanceof Error ? error.message : 'Could not read the current Cursor login.'
  }
  const current = sessionFromAuth(auth, readError)
  const accounts = readAccountRecords().map((account) => ({
    ...withLivePlan(account, auth),
    active: Boolean(current.email && account.email.toLowerCase() === current.email.toLowerCase()),
    usage: decorateUsage(account.id, readUsage(account.id)),
  }))
  return { accounts, current }
}

export function captureCurrentAccount(label?: string): AccountRecord {
  return saveAuthAccount(readCursorAuth(cursorStateDbPath()), label)
}

export function saveAuthAccount(auth: Record<string, string>, label?: string): AccountRecord {
  const email = auth['cursorAuth/cachedEmail']?.trim()
  if (!email || !auth['cursorAuth/accessToken']) {
    throw new Error('Cursor is not signed in, so there is no account to save.')
  }
  const id = accountIdFromAuth(auth)
  const now = new Date().toISOString()
  const accounts = readAccountRecords()
  const existing = accounts.find(
    (account) => account.id === id || account.email.toLowerCase() === email.toLowerCase(),
  )
  const record: AccountRecord = {
    id: existing?.id || id,
    label: displayLabel(label, existing?.label || email.split('@')[0] || email),
    email,
    name: existing?.name || null,
    membershipType: auth['cursorAuth/stripeMembershipType'] || existing?.membershipType || null,
    subscriptionStatus: auth['cursorAuth/stripeSubscriptionStatus'] || existing?.subscriptionStatus || null,
    signUpType: auth['cursorAuth/cachedSignUpType'] || existing?.signUpType || null,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    lastSwitchedAt: existing?.lastSwitchedAt || null,
  }
  writeSecret(record.id, auth)
  const next = existing
    ? accounts.map((account) => (account.id === existing.id ? record : account))
    : [...accounts, record]
  writeAccountRecords(next)
  return record
}

export function replaceLiveAuth(auth: Record<string, string>): void {
  writeCursorAuth(cursorStateDbPath(), auth, 'replace')
}

export function noteSwitched(accountId: string): void {
  assertId(accountId)
  const accounts = readAccountRecords()
  const now = new Date().toISOString()
  writeAccountRecords(
    accounts.map((account) => (account.id === accountId ? { ...account, lastSwitchedAt: now, updatedAt: now } : account)),
  )
}

export function updateAccount(
  accountId: string,
  patch: Partial<Pick<AccountRecord, 'label' | 'name' | 'membershipType' | 'subscriptionStatus'>>,
): AccountRecord {
  assertId(accountId)
  const accounts = readAccountRecords()
  const existing = accounts.find((account) => account.id === accountId)
  if (!existing) throw new Error('That account is not saved.')
  const next: AccountRecord = {
    ...existing,
    ...patch,
    label: patch.label !== undefined ? displayLabel(patch.label, existing.label) : existing.label,
    updatedAt: new Date().toISOString(),
  }
  writeAccountRecords(accounts.map((account) => (account.id === accountId ? next : account)))
  return next
}

export function removeAccount(accountId: string): void {
  assertId(accountId)
  const accounts = readAccountRecords()
  if (!accounts.some((account) => account.id === accountId)) {
    throw new Error('That account is not saved.')
  }
  writeAccountRecords(accounts.filter((account) => account.id !== accountId))
  fs.rmSync(secretFile(accountId), { force: true })
  fs.rmSync(usageFile(accountId), { force: true })
}

export interface ModelSettings {
  mode: 'auto' | 'manual'
  models: string[]
}

function modelNames(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const names = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 160)
  return [...new Set(names)].slice(0, 200)
}

export function readModelSettings(): ModelSettings {
  const parsed = readJson<unknown>(picksFile())
  if (Array.isArray(parsed)) {
    const models = modelNames(parsed)
    return { mode: models.length > 0 ? 'manual' : 'auto', models }
  }
  if (parsed && typeof parsed === 'object') {
    const record = parsed as { mode?: unknown; models?: unknown }
    const models = modelNames(record.models)
    return { mode: record.mode === 'manual' ? 'manual' : 'auto', models }
  }
  return { mode: 'auto', models: [] }
}

export function writeModelSettings(settings: ModelSettings): ModelSettings {
  const next: ModelSettings = {
    mode: settings.mode === 'manual' ? 'manual' : 'auto',
    models: modelNames(settings.models),
  }
  writeJson(picksFile(), next)
  return next
}

export function syncLiveTokens(auth: Record<string, string>): void {
  try {
    const live = readCursorAuth(cursorStateDbPath())
    const liveEmail = (live['cursorAuth/cachedEmail'] || '').toLowerCase()
    const nextEmail = (auth['cursorAuth/cachedEmail'] || '').toLowerCase()
    if (!liveEmail || liveEmail !== nextEmail) return
    const patch: Record<string, string> = {}
    const access = auth['cursorAuth/accessToken']
    const refresh = auth['cursorAuth/refreshToken']
    if (access) patch['cursorAuth/accessToken'] = access
    if (refresh) patch['cursorAuth/refreshToken'] = refresh
    if (Object.keys(patch).length === 0) return
    writeCursorAuth(cursorStateDbPath(), patch, 'merge')
  } catch {
    // The saved login is already updated. Cursor keeps its own copy until the next switch.
  }
}
