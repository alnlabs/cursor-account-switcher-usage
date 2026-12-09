import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatDate,
  formatDaysLeft,
  formatPercent,
  allowanceBar,
  chatBlock,
  modelJobs,
  modelChoice,
  modelRating,
  togglePick,
  smartPick,
  percentFilled,
  shareOfPeak,
  formatSpend,
  parseCycleDate,
  periodKind,
  planLabel,
  descriptionParts,
  plainText,
} from './format.ts'

test('plan labels stay readable', () => {
  assert.equal(planLabel('pro_plus'), 'Pro+')
  assert.equal(planLabel('unified_ultra'), 'Ultra')
  assert.equal(planLabel('free_trial'), 'Free trial')
  assert.equal(planLabel(null), 'Unknown plan')
})

test('a model bar fills against the model that was used the most', () => {
  assert.equal(shareOfPeak(100, 100), 100)
  assert.equal(shareOfPeak(50, 100), 50)
  assert.equal(shareOfPeak(1, 1000), 4)
  assert.equal(shareOfPeak(0, 100), 0)
  assert.equal(shareOfPeak(null, null), 0)
})

test('a used-up allowance fills the bar even when the reported percent is lower', () => {
  assert.equal(percentFilled(2000, 2000, 13.5), 100)
  assert.equal(percentFilled(1000, 2000, 13.5), 50)
  assert.equal(percentFilled(null, null, 13.5), 13.5)
})

test('bonus credit takes its own share of the same bar', () => {
  const full = allowanceBar(2000, 2000, 4867, 13.5)
  assert.ok(Math.abs((full.plan ?? 0) - (2000 / 6867) * 100) < 0.001)
  assert.ok(Math.abs((full.bonus ?? 0) - (4867 / 6867) * 100) < 0.001)
  assert.equal(Math.round(full.total ?? 0), 100)
  assert.equal(full.planFill, 100)
  const half = allowanceBar(1000, 2000, 0, 13.5)
  assert.equal(half.plan, 50)
  assert.equal(half.bonus, 0)
  assert.equal(half.total, 50)
  assert.deepEqual(allowanceBar(null, null, null, null), { plan: null, bonus: null, total: null, planFill: null })
})

test('chat stays open until included usage reaches 100 percent', () => {
  const open = chatBlock({ percentUsed: 16.14, onDemandLimitCents: null, resets: 'Dec 30, 2026' })
  assert.equal(open.title, 'You can chat')
  assert.match(open.detail, /until this reaches 100%/)
  const blocked = chatBlock({ percentUsed: 100, onDemandLimitCents: null, resets: 'Dec 30, 2026' })
  assert.equal(blocked.title, 'Chat stopped')
})

test('a model rating is overall until tasks are checked', () => {
  assert.deepEqual(modelRating(['Code', 'Review', 'Plan', 'Thinking'], []), { score: 5, label: 'Overall' })
  assert.deepEqual(modelRating(['Code'], []), { score: 3, label: 'Overall' })
  assert.deepEqual(modelRating([], []), { score: 1, label: 'Overall' })
  assert.deepEqual(modelRating(['Code', 'Review'], ['Code']), { score: 5, label: 'Code' })
  assert.deepEqual(modelRating(['Code'], ['Code', 'Design']), { score: 3, label: 'Code · Design' })
  assert.deepEqual(modelRating(['Images'], ['Code']), { score: 1, label: 'Code' })
  assert.deepEqual(modelRating(['Code', 'Test', 'Review'], ['Code', 'Test', 'Review', 'Design']), {
    score: 4,
    label: '3 of 4 tasks',
  })
})

test('a used model says whether Cursor or the user chose it', () => {
  assert.equal(modelChoice({ model: 'grok-4.7', autoCents: 100, apiCents: 0 }), 'auto')
  assert.equal(modelChoice({ model: 'grok-4.7', autoCents: 0, apiCents: 40 }), 'user')
  assert.equal(modelChoice({ model: 'default', autoBucket: ['default'], autoCents: 10, apiCents: 10 }), 'auto')
  assert.equal(modelChoice({ model: 'grok-4.7', autoCents: 10, apiCents: 10 }), null)
  assert.equal(modelChoice({ model: 'grok-4.7', counts: { auto: 3, user: 0 } }), 'auto')
  assert.equal(modelChoice({ model: 'grok-4.7', counts: { auto: 1, user: 2 } }), 'user')
})

test('models carry programming badges from their description', () => {
  assert.deepEqual(modelJobs('grok-4.7', 'Agent, Plan, Thinking, Max mode'), ['Code', 'Review', 'Plan', 'Thinking'])
  assert.ok(modelJobs('claude-sonnet', 'Great for daily use. Good at most things.').includes('Code'))
  assert.ok(modelJobs('vision-model', 'Reads screenshots and images').includes('Images'))
  assert.deepEqual(modelJobs('plain', ''), ['Code'])
})

test('smart pick follows the project and the work', () => {
  const models = [
    { model: 'Grok 4.7', jobs: ['Code', 'Review', 'Plan', 'Thinking'], used: true },
    { model: 'Fast coder', jobs: ['Code'], used: false },
    { model: 'Designer', jobs: ['Design', 'Images'], used: false },
    { model: 'Tester', jobs: ['Test', 'Code'], used: false },
  ]
  const app = smartPick(models, { project: 'app', work: ['code'], depth: 'everyday' })
  assert.deepEqual(app.ids, ['Tester', 'Designer'])
  assert.match(app.note, /for an app/)
  const familiar = smartPick(
    [
      { model: 'New coder', jobs: ['Code'], used: false },
      { model: 'Grok 4.7', jobs: ['Code'], used: true },
    ],
    { project: 'data', work: ['code'], depth: 'everyday' },
  )
  assert.deepEqual(familiar.ids, ['Grok 4.7'])
  const design = smartPick(models, { project: 'design', work: ['design'], depth: 'everyday' })
  assert.equal(design.ids[0], 'Designer')
  const mixed = smartPick(
    [
      { model: 'Writer', jobs: ['Docs', 'Chat'], used: false },
      { model: 'Designer', jobs: ['Design', 'Images'], used: false },
      { model: 'Grok 4.7', jobs: ['Code', 'Plan'], used: true },
    ],
    { project: ['docs', 'design'], work: [], depth: 'everyday' },
  )
  assert.deepEqual(mixed.ids, ['Grok 4.7', 'Writer', 'Designer'])
  assert.match(mixed.note, /writing and design/)
  const hard = smartPick(
    [
      { model: 'Fast coder', jobs: ['Code'], used: true },
      { model: 'Reasoner', jobs: ['Thinking', 'Plan'], used: false },
    ],
    { project: 'app', work: ['code'], depth: 'hard' },
  )
  assert.deepEqual(hard.ids, ['Fast coder', 'Reasoner'])
  assert.deepEqual(smartPick(models, {}).ids, [])
  assert.match(
    smartPick([{ model: 'Painter', jobs: ['Images'] }], { project: 'library', work: ['test'], depth: 'everyday' }).note,
    /Choose the cards yourself/,
  )
})

test('selecting a model keeps the rest of the shortlist', () => {
  assert.deepEqual(togglePick(['Grok 4.7'], 'Claude'), ['Grok 4.7', 'Claude'])
  assert.deepEqual(togglePick(['Grok 4.7', 'Claude'], 'Grok 4.7'), ['Claude'])
  assert.deepEqual(togglePick(['Grok 4.7'], '  '), ['Grok 4.7'])
})

test('model descriptions drop html tags', () => {
  assert.equal(plainText('<p>Fast <b>coding</b> &amp; review</p>'), 'Fast coding & review')
  assert.equal(plainText('&lt;span&gt;Agent&lt;/span&gt;'), 'Agent')
})

test('model descriptions keep bold, italic, and link labels', () => {
  assert.deepEqual(
    descriptionParts('**Claude Sonnet 4** Great for daily use. *Version: high effort*'),
    [
      { kind: 'strong', text: 'Claude Sonnet 4' },
      { kind: 'text', text: ' Great for daily use. ' },
      { kind: 'em', text: 'Version: high effort' },
    ],
  )
  assert.deepEqual(descriptionParts('policies. [Learn more](https://cursor.com/docs/models)'), [
    { kind: 'text', text: 'policies. Learn more' },
  ])
  assert.deepEqual(descriptionParts('**Name** Hello *Version: high'), [
    { kind: 'strong', text: 'Name' },
    { kind: 'text', text: ' Hello' },
  ])
})

test('billing dates accept iso strings and epoch milliseconds', () => {
  assert.equal(parseCycleDate('2026-10-01T00:00:00.000Z'), '2026-10-01T00:00:00.000Z')
  assert.equal(parseCycleDate('1792405460651'), new Date(1792405460651).toISOString())
  assert.equal(parseCycleDate('not-a-date'), null)
  assert.equal(parseCycleDate(''), null)
})

test('period length distinguishes a week from a month', () => {
  const weekStart = new Date(1792405460651).toISOString()
  const weekEnd = new Date(1793010260651).toISOString()
  assert.equal(periodKind(weekStart, weekEnd), 'week')
  assert.equal(periodKind('2026-10-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z'), 'month')
})

test('usage figures format without dropping a real zero', () => {
  assert.equal(formatPercent(0), '0%')
  assert.equal(formatPercent(7.08), '7.1%')
  assert.equal(formatPercent(null), '—')
  assert.equal(formatSpend(0, 2000), '$0.00 of $20.00 included')
  assert.equal(formatDate(null), '—')
  assert.equal(formatDaysLeft('2000-01-01T00:00:00.000Z'), 'Ended')
})
