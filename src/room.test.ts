import assert from 'node:assert/strict'
import test from 'node:test'
import { byRoomLeft } from './room.ts'

test('accounts with the most included usage left come first', () => {
  const ordered = byRoomLeft([
    { label: 'Ada', saved: true, remainingCents: 200, quotaPercent: 80 },
    { label: 'Grace', saved: true, remainingCents: 900, quotaPercent: 10 },
    { label: 'Lin', saved: false, remainingCents: 5000, quotaPercent: 0 },
    { label: 'Ken', saved: true, remainingCents: null, quotaPercent: 5 },
  ])
  assert.deepEqual(
    ordered.map((account) => account.label),
    ['Grace', 'Ada', 'Ken'],
  )
})
