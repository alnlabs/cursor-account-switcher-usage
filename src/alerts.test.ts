import assert from 'node:assert/strict'
import test from 'node:test'
import { allowanceWarnings, statusLine } from './alerts.ts'

test('the warning includes the account in use and saved accounts past the limit', () => {
  const warnings = allowanceWarnings(
    [
      { id: 'ada', label: 'Ada', email: 'ada@example.com', percent: 86, active: true, periodEnd: '2026-12-20', onDemandCents: 0, saved: true },
      { id: 'grace', label: 'Grace', email: 'grace@example.com', percent: 40, active: false, periodEnd: '2026-12-20', onDemandCents: 0, saved: true },
      { id: 'ken', label: 'Ken', email: 'ken@example.com', percent: 100, active: false, periodEnd: '2026-12-20', onDemandCents: 250, saved: true },
      { id: 'live', label: 'Live', email: 'live@example.com', percent: 99, active: false, periodEnd: null, onDemandCents: 0, saved: false },
    ],
    80,
  )
  assert.deepEqual(
    warnings.map((warning) => warning.label),
    ['Ken', 'Ada'],
  )
  assert.equal(warnings[0]?.onDemand, true)
  assert.equal(warnings[1]?.active, true)
  assert.equal(warnings[0]?.key, 'ken:2026-12-20')
})

test('the status bar names the account in use when it is near the limit', () => {
  const line = statusLine('ada@example.com', [
    { id: 'ada', label: 'Ada', email: 'ada@example.com', percent: 86, active: true, periodEnd: null, onDemand: false, key: 'ada:open' },
  ])
  assert.equal(line.text, '$(warning) Using ada@example.com · 86%')
})
