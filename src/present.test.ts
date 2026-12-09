import assert from 'node:assert/strict'
import test from 'node:test'
import { toDeskState } from './present.ts'
import type { CurrentSession } from './types.ts'

const current: CurrentSession = {
  email: 'ada@example.com',
  membershipType: 'pro',
  subscriptionStatus: 'active',
  signUpType: 'Google',
  accountId: 'auth0_user_ada',
  loggedIn: true,
  readError: null,
}

test('shows the signed-in account before it is saved', () => {
  const state = toDeskState({ accounts: [], current }, { notice: null, busy: true })
  assert.equal(state.accounts.length, 1)
  assert.equal(state.accounts[0]?.email, 'ada@example.com')
  assert.equal(state.accounts[0]?.saved, false)
  assert.equal(state.accounts[0]?.plan, 'Pro')
  assert.equal(state.accounts[0]?.periodStart, 'Loading…')
  assert.equal(state.loggedIn, true)
})
