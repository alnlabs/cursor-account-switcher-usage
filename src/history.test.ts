import assert from 'node:assert/strict'
import test from 'node:test'
import { localDay, mergeSpendHistory, spendWindows } from './history.ts'
import type { DailyUse } from './types.ts'

function day(dayKey: string, cents: number): DailyUse {
  return { day: dayKey, cents, models: [] }
}

test('daily history keeps earlier days when a later period arrives', () => {
  const merged = mergeSpendHistory(
    [day('2026-12-01', 100), day('2026-12-02', 40)],
    [day('2026-12-08', 25), day('2026-12-02', 55)],
  )
  assert.deepEqual(
    merged.map((item) => [item.day, item.cents]),
    [
      ['2026-12-01', 100],
      ['2026-12-02', 55],
      ['2026-12-08', 25],
    ],
  )
})

test('this period sits next to the previous period of the same length', () => {
  const start = '2026-12-08T12:00:00.000Z'
  const end = '2026-12-15T12:00:00.000Z'
  const startDay = localDay(start)
  const previousStart = localDay(new Date(new Date(start).getTime() - 7 * 86_400_000).toISOString())
  assert.ok(startDay && previousStart)
  const windows = spendWindows([day(previousStart, 30), day(startDay, 70), day('1999-01-01', 5)], start, end)
  assert.deepEqual(windows.current.map((item) => item.day), [startDay])
  assert.deepEqual(windows.previous.map((item) => item.day), [previousStart])
  assert.equal(windows.currentCents, 70)
  assert.equal(windows.previousCents, 30)
})
