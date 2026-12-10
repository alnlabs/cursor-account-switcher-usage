import assert from 'node:assert/strict'
import test from 'node:test'
import {
  catalogFromPayload,
  choiceCountsFromEvents,
  dailyFromPayload,
  interpretLoginStatus,
  modelsFromPayload,
  usageFromPayloads,
} from './usage.ts'

test('current period usage wins over the monthly summary', () => {
  const parsed = usageFromPayloads({
    period: {
      billingCycleStart: '1792405460651',
      billingCycleEnd: '1793010260651',
      displayMessage: "You've used 7% of your included usage",
      planUsage: {
        totalPercentUsed: 7.08,
        autoPercentUsed: 7.08,
        apiPercentUsed: 0,
        includedSpend: 1200,
        limit: 2000,
        remaining: 800,
      },
      spendLimitUsage: { individualUsed: 50, individualLimit: 1000 },
    },
    summary: {
      membershipType: 'ultra',
      billingCycleStart: '2026-10-01T00:00:00.000Z',
      billingCycleEnd: '2026-11-01T00:00:00.000Z',
      individualUsage: { plan: { totalPercentUsed: 0, used: 1, limit: 9 } },
    },
    stripe: { membershipType: 'pro', subscriptionStatus: 'active' },
    me: { name: 'Ada Lovelace' },
  })

  assert.equal(parsed.totalPercentUsed, 7.08)
  assert.equal(parsed.apiPercentUsed, 0)
  assert.equal(parsed.includedSpendCents, 1200)
  assert.equal(parsed.limitCents, 2000)
  assert.equal(parsed.onDemandUsedCents, 50)
  assert.equal(parsed.totalSpendCents, null)
  assert.equal(parsed.models.length, 0)
  assert.equal(parsed.periodKind, 'week')
  assert.equal(parsed.membershipType, 'pro')
  assert.equal(parsed.subscriptionStatus, 'active')
  assert.equal(parsed.name, 'Ada Lovelace')
  assert.equal(parsed.billingCycleStart, new Date(1792405460651).toISOString())
})

test('summary dates and percents are used when the period request is missing', () => {
  const parsed = usageFromPayloads({
    summary: {
      membershipType: 'ultra',
      billingCycleStart: '2026-10-01T00:00:00.000Z',
      billingCycleEnd: '2026-11-01T00:00:00.000Z',
      individualUsage: {
        plan: { totalPercentUsed: 15, autoPercentUsed: 4, apiPercentUsed: 11, used: 300, limit: 4000 },
      },
    },
  })

  assert.equal(parsed.periodKind, 'month')
  assert.equal(parsed.totalPercentUsed, 15)
  assert.equal(parsed.autoPercentUsed, 4)
  assert.equal(parsed.apiPercentUsed, 11)
  assert.equal(parsed.includedSpendCents, 300)
  assert.equal(parsed.membershipType, 'ultra')
  assert.equal(parsed.billingCycleEnd, '2026-11-01T00:00:00.000Z')
})

test('plan info and model usage match the desktop account fields', () => {
  const parsed = usageFromPayloads({
    period: {
      planUsage: {
        totalSpend: 1800,
        includedSpend: 1200,
        bonusSpend: 100,
        remaining: 800,
        limit: 2000,
        autoSpend: 900,
        apiSpend: 300,
        autoLimit: 2000,
        apiLimit: 2000,
        autoPercentUsed: 45,
        apiPercentUsed: 15,
        totalPercentUsed: 60,
        remainingBonus: true,
        bonusTooltip: 'We work with model providers to give you free usage beyond what you have purchased.',
      },
      spendLimitUsage: {
        individualUsed: 40,
        individualLimit: 500,
        pooledUsed: 80,
        pooledLimit: 2000,
      },
    },
    plan: {
      planInfo: { planName: 'Pro+', includedAmountCents: 2000, price: '$60/mo', billingCycleEnd: '1793010260651' },
    },
  })
  const models = modelsFromPayload({
    aggregations: [
      { modelIntent: 'composer', inputTokens: '1200', outputTokens: 400, cacheReadTokens: 8000, totalCents: 90 },
      { model_intent: 'gpt', input_tokens: 100, output_tokens: 20, total_cents: 10, request_cost: 2 },
    ],
  })

  assert.equal(parsed.planName, 'Pro+')
  assert.equal(parsed.planPrice, '$60/mo')
  assert.equal(parsed.includedAmountCents, 2000)
  assert.equal(parsed.totalSpendCents, 1800)
  assert.equal(parsed.remainingBonus, true)
  assert.match(parsed.bonusTooltip ?? '', /free usage/)
  assert.equal(parsed.autoSpendCents, 900)
  assert.equal(parsed.apiSpendCents, 300)
  assert.equal(parsed.pooledUsedCents, 80)
  assert.equal(parsed.billingCycleEnd, new Date(1793010260651).toISOString())
  assert.equal(models[0]?.model, 'composer')
  assert.equal(models[0]?.inputTokens, 1200)
  assert.equal(models[0]?.cents, 90)
  assert.equal(models[1]?.requests, 2)
})

test('usage events split a model Cursor chose from one the user picked', () => {
  const counts = choiceCountsFromEvents(
    {
      usageEvents: [
        {
          details: {
            requestedModelSelection: { modelId: 'default' },
            routedModel: 'grok-4.7',
          },
        },
        {
          details: {
            requested_model_selection: { model_id: 'claude-sonnet' },
            effective_model_selection: { model_id: 'claude-sonnet' },
          },
        },
      ],
    },
    ['default'],
  )
  assert.deepEqual(counts.get('grok-4.7'), { auto: 1, user: 0 })
  assert.deepEqual(counts.get('claude-sonnet'), { auto: 0, user: 1 })
})

test('available models keep a purpose and skip hidden ones', () => {
  const catalog = catalogFromPayload({
    models: [
      {
        name: 'grok-4.7',
        clientDisplayName: 'Grok 4.7',
        tagline: '<span>Fast <b>everyday</b> coding</span>',
        supportsAgent: true,
        legacySlugs: ['grok-4.7-high'],
      },
      { name: 'hidden-model', isHidden: true, tagline: 'Do not show' },
      { name: 'chat-only', isChatOnly: true },
      {
        name: 'long-task',
        tooltipData: { markdownContent: '<p>Best for <a href="https://example.com">long tasks</a>.</p>' },
      },
    ],
  })
  const grok = catalog.find((model) => model.name === 'grok-4.7')
  assert.equal(catalog.length, 3)
  assert.equal(catalog.find((model) => model.name === 'long-task')?.purpose, 'Best for long tasks.')
  assert.equal(grok?.label, 'Grok 4.7')
  assert.equal(grok?.purpose, 'Fast everyday coding')
  assert.equal(grok?.aliases.includes('grok-4.7-high'), true)
  assert.equal(catalog.find((model) => model.name === 'chat-only')?.purpose, 'Chat')
})

test('daily spend is summed by local day', () => {
  const day = new Date('2026-12-08T18:30:00').getTime()
  const parsed = dailyFromPayload({
    dailySpend: [
      { day: String(day), category: 'composer', spendCents: 40 },
      { day: day, category: 'chat', spendCents: 15 },
      { day: String(day + 86_400_000), category: 'composer', spendCents: 10 },
    ],
  })
  assert.equal(parsed.length, 2)
  assert.equal(parsed[0]?.cents, 55)
  assert.equal(parsed[0]?.models[0]?.model, 'composer')
  assert.equal(parsed[0]?.models[0]?.cents, 40)
  assert.equal(parsed[0]?.models[1]?.model, 'chat')
  assert.equal(parsed[1]?.cents, 10)
  assert.equal(parsed[1]?.models[0]?.model, 'composer')
})

test('a saved login is rejected only when Cursor refuses it', () => {
  assert.equal(interpretLoginStatus(200), 'ok')
  assert.equal(interpretLoginStatus(401), 'rejected')
  assert.equal(interpretLoginStatus(403), 'rejected')
  assert.equal(interpretLoginStatus(404), 'rejected')
  assert.equal(interpretLoginStatus(500), 'unreachable')
  assert.equal(interpretLoginStatus(429), 'unreachable')
  assert.equal(interpretLoginStatus(null), 'unreachable')
})
