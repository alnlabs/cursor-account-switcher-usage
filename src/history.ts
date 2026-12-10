import fs from 'node:fs'
import path from 'node:path'
import { usageDir } from './paths.ts'
import type { DailyUse } from './types.ts'

const KEEP_DAYS = 400

export interface SpendWindows {
  current: DailyUse[]
  previous: DailyUse[]
  currentCents: number
  previousCents: number
}

function assertId(accountId: string): void {
  if (!/^[\w.-]+$/.test(accountId)) throw new Error('Invalid account id.')
}

function historyFile(accountId: string): string {
  assertId(accountId)
  return path.join(usageDir(), `${accountId}.history.json`)
}

function sumCents(days: DailyUse[]): number {
  return days.reduce((total, day) => total + day.cents, 0)
}

export function localDay(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function mergeSpendHistory(previous: readonly DailyUse[], incoming: readonly DailyUse[]): DailyUse[] {
  const byDay = new Map<string, DailyUse>()
  for (const day of previous) {
    if (day.day) byDay.set(day.day, day)
  }
  for (const day of incoming) {
    if (day.day) byDay.set(day.day, day)
  }
  return [...byDay.values()].sort((left, right) => left.day.localeCompare(right.day)).slice(-KEEP_DAYS)
}

export function spendWindows(days: readonly DailyUse[], cycleStart: string | null, cycleEnd: string | null): SpendWindows {
  const start = localDay(cycleStart)
  const end = localDay(cycleEnd)
  if (!start) {
    const current = [...days].sort((left, right) => left.day.localeCompare(right.day))
    return { current, previous: [], currentCents: sumCents(current), previousCents: 0 }
  }
  let previousStart: string | null = null
  if (cycleStart && cycleEnd) {
    const startMs = new Date(cycleStart).getTime()
    const endMs = new Date(cycleEnd).getTime()
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      previousStart = localDay(new Date(startMs - (endMs - startMs)).toISOString())
    }
  }
  const current: DailyUse[] = []
  const previous: DailyUse[] = []
  for (const day of days) {
    if (day.day >= start && (!end || day.day < end)) current.push(day)
    else if (previousStart && day.day >= previousStart && day.day < start) previous.push(day)
  }
  current.sort((left, right) => left.day.localeCompare(right.day))
  previous.sort((left, right) => left.day.localeCompare(right.day))
  return { current, previous, currentCents: sumCents(current), previousCents: sumCents(previous) }
}

export function readSpendHistory(accountId: string): DailyUse[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(historyFile(accountId), 'utf8')) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const day = (item as { day?: unknown }).day
      const cents = (item as { cents?: unknown }).cents
      if (typeof day !== 'string' || typeof cents !== 'number' || !Number.isFinite(cents)) return []
      const models = Array.isArray((item as { models?: unknown }).models) ? (item as { models: DailyUse['models'] }).models : []
      return [{ day, cents, models }]
    })
  } catch {
    return []
  }
}

export function recordSpend(accountId: string, incoming: readonly DailyUse[]): DailyUse[] {
  const next = mergeSpendHistory(readSpendHistory(accountId), incoming)
  const file = historyFile(accountId)
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(temporary, file)
  return next
}

export function usageWithHistory(
  accountId: string,
  usage: { daily: DailyUse[]; billingCycleStart: string | null; billingCycleEnd: string | null },
): { daily: DailyUse[]; currentPeriodCents: number; previousPeriodCents: number | null } {
  const stored = readSpendHistory(accountId)
  const days = stored.length ? stored : usage.daily
  const windows = spendWindows(days, usage.billingCycleStart, usage.billingCycleEnd)
  const daily = [...windows.previous, ...windows.current]
  return {
    daily: daily.length ? daily : usage.daily,
    currentPeriodCents: windows.currentCents,
    previousPeriodCents: windows.previous.length ? windows.previousCents : null,
  }
}
