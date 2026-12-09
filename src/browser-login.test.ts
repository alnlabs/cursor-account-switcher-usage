import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { createLoginLink } from './browser-login.ts'

test('login link carries the challenge and keeps the verifier out of the browser', () => {
  const link = createLoginLink()
  const url = new URL(link.url)
  assert.equal(url.origin, 'https://cursor.com')
  assert.equal(url.pathname, '/loginDeepControl')
  assert.equal(url.searchParams.get('mode'), 'login')
  assert.equal(url.searchParams.get('uuid'), link.uuid)
  const challenge = createHash('sha256').update(link.verifier).digest('base64url')
  assert.equal(url.searchParams.get('challenge'), challenge)
  assert.equal(url.searchParams.has('verifier'), false)
})
