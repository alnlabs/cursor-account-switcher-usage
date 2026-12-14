import assert from 'node:assert/strict'
import test from 'node:test'
import { folderOffer, signedInAccountId } from './folders.ts'

const saved = ['ada', 'grace']

test('a folder with no memory keeps the account that is signed in', () => {
  assert.deepEqual(
    folderOffer({ folder: '/work/app', rememberedId: null, currentId: 'ada', snooze: null, savedIds: saved }),
    { kind: 'remember', accountId: 'ada' },
  )
})

test('opening a folder offers the account last used there', () => {
  assert.deepEqual(
    folderOffer({ folder: '/work/app', rememberedId: 'grace', currentId: 'ada', snooze: null, savedIds: saved }),
    { kind: 'offer', accountId: 'grace' },
  )
})

test('a folder stays quiet when the signed-in account is the one it remembers', () => {
  const currentId = signedInAccountId(
    [
      { id: 'google-oauth2_user_grace', active: true },
      { id: 'auth0_user_ada', active: false },
    ],
    'grace_gmail.com',
  )
  assert.equal(currentId, 'google-oauth2_user_grace')
  assert.equal(
    folderOffer({
      folder: '/work/app',
      rememberedId: 'google-oauth2_user_grace',
      currentId,
      snooze: null,
      savedIds: ['google-oauth2_user_grace', 'auth0_user_ada'],
    }).kind,
    'quiet',
  )
})

test('a declined offer stays quiet until the signed-in account changes', () => {
  assert.equal(
    folderOffer({
      folder: '/work/app',
      rememberedId: 'grace',
      currentId: 'ada',
      snooze: { rememberedId: 'grace', currentId: 'ada' },
      savedIds: saved,
    }).kind,
    'quiet',
  )
  assert.equal(
    folderOffer({
      folder: '/work/app',
      rememberedId: 'grace',
      currentId: 'ken',
      snooze: { rememberedId: 'grace', currentId: 'ada' },
      savedIds: ['ada', 'grace', 'ken'],
    }).kind,
    'offer',
  )
})
