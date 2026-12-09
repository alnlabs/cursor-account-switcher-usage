import assert from 'node:assert/strict'
import fs, { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

const home = mkdtempSync(path.join(tmpdir(), 'cursor-accounts-'))
process.env.CURSOR_ACCOUNTS_HOME = home
process.env.CURSOR_STATE_DB = path.join(home, 'state.vscdb')

function token(sub: string): string {
  const body = Buffer.from(
    JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString('base64url')
  return `h.${body}.s`
}

test('saves each signed-in login and keeps secrets out of the desk list', async () => {
  const db = await import('../scripts/cursor-db.cjs')
  const store = await import('./store.ts')
  const database = process.env.CURSOR_STATE_DB || ''

  fs.chmodSync(home, 0o755)
  db.writeCursorAuth(database, {
    'cursorAuth/accessToken': token('auth0|user_ada'),
    'cursorAuth/refreshToken': 'refresh-ada',
    'cursorAuth/cachedEmail': 'ada@example.com',
    'cursorAuth/stripeMembershipType': 'pro',
    'cursorAuth/stripeSubscriptionStatus': 'active',
    'cursorAuth/cachedSignUpType': 'Google',
  })
  const ada = store.captureCurrentAccount('Ada')
  assert.equal(ada.email, 'ada@example.com')
  assert.equal(ada.label, 'Ada')
  assert.equal(ada.membershipType, 'pro')
  assert.equal(fs.statSync(home).mode & 0o777, 0o700)
  assert.equal(fs.statSync(path.join(home, 'secrets', `${ada.id}.json`)).mode & 0o777, 0o600)
  assert.equal(fs.statSync(path.join(home, 'accounts.json')).mode & 0o777, 0o600)

  db.writeCursorAuth(
    database,
    {
      'cursorAuth/accessToken': token('auth0|user_grace'),
      'cursorAuth/refreshToken': 'refresh-grace',
      'cursorAuth/cachedEmail': 'grace@example.com',
      'cursorAuth/stripeMembershipType': 'ultra',
      'cursorAuth/stripeSubscriptionStatus': 'active',
    },
    'replace',
  )
  const grace = store.captureCurrentAccount()
  assert.equal(grace.label, 'grace')

  const listed = store.listAccounts()
  assert.equal(listed.accounts.length, 2)
  assert.equal(listed.accounts.find((account) => account.email === 'grace@example.com')?.active, true)
  assert.equal(listed.accounts.find((account) => account.email === 'ada@example.com')?.active, false)
  assert.equal(JSON.stringify(listed).includes('refresh-ada'), false)
  assert.equal(JSON.stringify(listed).includes('refresh-grace'), false)

  store.updateAccount(ada.id, { label: 'Work' })
  assert.equal(store.listAccounts().accounts.find((account) => account.id === ada.id)?.label, 'Work')

  store.removeAccount(ada.id)
  const remaining = store.listAccounts()
  assert.equal(remaining.accounts.length, 1)
  assert.equal(remaining.accounts[0]?.email, 'grace@example.com')
  assert.equal(store.readSecret(ada.id), null)
})
