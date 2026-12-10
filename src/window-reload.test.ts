import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  noteSeenReload,
  readReloadRequest,
  shouldReloadWindow,
  takeReloadRequest,
  writeReloadRequest,
} from './window-reload.ts'

const dir = mkdtempSync(path.join(tmpdir(), 'cursor-reload-'))
const file = path.join(dir, 'reload-windows.json')

test('a window ignores the reload request it already applied', () => {
  assert.equal(shouldReloadWindow('same', { id: 'same', at: '' }), false)
  assert.equal(shouldReloadWindow(null, null), false)
  noteSeenReload('same')
  writeReloadRequest('same', file)
  assert.equal(takeReloadRequest(file), null)
})

test('a window reloads when another window publishes a new request', () => {
  noteSeenReload('old')
  writeReloadRequest('new', file)
  const request = takeReloadRequest(file)
  assert.equal(request?.id, 'new')
  assert.equal(readReloadRequest(file)?.id, 'new')
  assert.equal(takeReloadRequest(file), null)
})
