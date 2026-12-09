import assert from 'node:assert/strict'
import test from 'node:test'
import { liveHandoffAllowed } from './handoff.ts'

test('in-place switch is allowed only when login links can store a saved session', () => {
  assert.equal(liveHandoffAllowed(true, 'off'), true)
  assert.equal(liveHandoffAllowed(true, undefined), true)
  assert.equal(liveHandoffAllowed(true, ''), true)
  assert.equal(liveHandoffAllowed(false, 'off'), false)
  assert.equal(liveHandoffAllowed(true, 'active'), false)
})

test('current Cursor accepts a saved login when the old killswitch is gone', () => {
  assert.equal(liveHandoffAllowed(false, undefined, false), true)
  assert.equal(liveHandoffAllowed(false, 'active', false), true)
})
