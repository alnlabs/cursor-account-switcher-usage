import assert from 'node:assert/strict'
import test from 'node:test'
import { changelogLine, highestReleaseLevel, nextVersion, pushedCommitRange, releaseLevel } from './version-bump.ts'

test('a fix or an untyped commit stays a patch', () => {
  assert.equal(releaseLevel('fix: keep the current login when the handoff fails'), 'patch')
  assert.equal(releaseLevel('Let account switch hand off a saved login on current Cursor.'), 'patch')
})

test('a feature commit is a minor release', () => {
  assert.equal(releaseLevel('feat: show model picks on the desk'), 'minor')
  assert.equal(releaseLevel('feature(desk): add a usage chart'), 'minor')
})

test('a breaking commit is a major release', () => {
  assert.equal(releaseLevel('feat!: store logins in a new file layout'), 'major')
  assert.equal(releaseLevel('breaking: drop the old switch command'), 'major')
  assert.equal(releaseLevel('fix: rename the saved login\n\nBREAKING CHANGE: account ids change'), 'major')
})

test('the highest change in a push decides the version', () => {
  assert.equal(
    highestReleaseLevel(['fix: correct the period label', 'feat: add account rename', 'docs: mention reload']),
    'minor',
  )
  assert.equal(highestReleaseLevel(['feat: add rename', 'feat!: change the saved login file']), 'major')
  assert.equal(highestReleaseLevel([]), 'patch')
})

test('a missing previous commit does not ask git for that range', () => {
  const before = 'a7dbd491f3eefb2e5ee2efc5099b0397467900e1'
  assert.deepEqual(pushedCommitRange(before, () => false), ['-1'])
  assert.deepEqual(pushedCommitRange(before, (sha) => sha === before), [`${before}..HEAD`])
  assert.deepEqual(pushedCommitRange('0'.repeat(40), () => true), ['-1'])
  assert.deepEqual(pushedCommitRange('', () => true), ['-1'])
})

test('the chosen level raises only that part of the version', () => {
  assert.equal(nextVersion('1.0.2', 'patch'), '1.0.3')
  assert.equal(nextVersion('1.0.2', 'minor'), '1.1.0')
  assert.equal(nextVersion('1.4.8', 'major'), '2.0.0')
  assert.equal(changelogLine('minor'), 'Minor release for a new feature.')
})
