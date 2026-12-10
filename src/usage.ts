import { recordSpend } from './history.ts'
import { emailFromToken, sessionCookie, tokenExpired } from './jwt.ts'
import { isAutoModelName, modelChoice, periodKind, parseCycleDate, plainText } from './format.ts'
import {
  readAccountRecords,
  readSecret,
  syncLiveTokens,
  updateAccount,
  writeSecret,
  writeUsage,
} from './store.ts'
import type { CatalogModel, DailyUse, ModelUse, ParsedUsage, UsageSnapshot } from './types.ts'

const CURSOR_CLIENT_ID = 'KbZUR41cY7W6zRSdpSUJ7I7mLYBKOCmB'

class HttpError extends Error {
  readonly status: number

  constructor(status: number, body: string) {
    super(publicFailure(status, body))
    this.status = status
  }
}

function publicFailure(status: number, body: string): string {
  if (status === 401 || status === 403) {
    return 'Cursor rejected this saved login. Open that account and save it again.'
  }
  const clean = body
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[token]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160)
  return clean ? `Cursor usage request failed (${status}). ${clean}` : `Cursor usage request failed (${status}).`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)
  return null
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function firstNum(values: unknown[]): number | null {
  for (const value of values) {
    const parsed = num(value)
    if (parsed != null) return parsed
  }
  return null
}

function firstBool(values: unknown[]): boolean | null {
  for (const value of values) {
    if (typeof value === 'boolean') return value
  }
  return null
}

function firstStr(values: unknown[]): string | null {
  for (const value of values) {
    const parsed = str(value)
    if (parsed) return parsed
  }
  return null
}

function child(record: Record<string, unknown> | null, key: string): Record<string, unknown> | null {
  if (!record) return null
  const value = record[key] ?? record[snake(key)]
  return isRecord(value) ? value : null
}

function snake(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
}

function field(record: Record<string, unknown> | null, key: string): unknown {
  if (!record) return undefined
  return record[key] ?? record[snake(key)]
}

export function usageFromPayloads(parts: {
  period?: unknown
  summary?: unknown
  stripe?: unknown
  me?: unknown
  plan?: unknown
}): ParsedUsage {
  const period = isRecord(parts.period) ? parts.period : {}
  const summary = isRecord(parts.summary) ? parts.summary : {}
  const stripe = isRecord(parts.stripe) ? parts.stripe : {}
  const me = isRecord(parts.me) ? parts.me : {}
  const planRoot = isRecord(parts.plan) ? parts.plan : {}
  const planUsage = child(period, 'planUsage')
  const spend = child(period, 'spendLimitUsage')
  const planInfo = child(planRoot, 'planInfo')
  const individual = child(summary, 'individualUsage')
  const summaryPlan = child(individual, 'plan') ?? child(summary, 'plan')
  const onDemand = child(individual, 'onDemand') ?? child(summary, 'onDemand')
  const billingCycleStart = parseCycleDate(field(period, 'billingCycleStart') ?? field(summary, 'billingCycleStart') ?? null)
  const billingCycleEnd = parseCycleDate(
    field(period, 'billingCycleEnd') ?? field(summary, 'billingCycleEnd') ?? field(planInfo, 'billingCycleEnd') ?? null,
  )

  return {
    billingCycleStart,
    billingCycleEnd,
    periodKind: periodKind(billingCycleStart, billingCycleEnd),
    totalPercentUsed: firstNum([field(planUsage, 'totalPercentUsed'), field(summaryPlan, 'totalPercentUsed')]),
    autoPercentUsed: firstNum([field(planUsage, 'autoPercentUsed'), field(summaryPlan, 'autoPercentUsed')]),
    apiPercentUsed: firstNum([field(planUsage, 'apiPercentUsed'), field(summaryPlan, 'apiPercentUsed')]),
    includedSpendCents: firstNum([field(planUsage, 'includedSpend'), field(summaryPlan, 'used')]),
    limitCents: firstNum([field(planUsage, 'limit'), field(summaryPlan, 'limit')]),
    remainingCents: firstNum([field(planUsage, 'remaining'), field(summaryPlan, 'remaining')]),
    totalSpendCents: firstNum([field(planUsage, 'totalSpend')]),
    bonusSpendCents: firstNum([field(planUsage, 'bonusSpend')]),
    autoSpendCents: firstNum([field(planUsage, 'autoSpend')]),
    apiSpendCents: firstNum([field(planUsage, 'apiSpend')]),
    autoLimitCents: firstNum([field(planUsage, 'autoLimit')]),
    apiLimitCents: firstNum([field(planUsage, 'apiLimit')]),
    onDemandUsedCents: firstNum([field(spend, 'individualUsed'), field(onDemand, 'used')]),
    onDemandLimitCents: firstNum([field(spend, 'individualLimit'), field(onDemand, 'limit')]),
    pooledUsedCents: firstNum([field(spend, 'pooledUsed')]),
    pooledLimitCents: firstNum([field(spend, 'pooledLimit')]),
    overallUsedCents: firstNum([field(spend, 'overallUsed')]),
    overallLimitCents: firstNum([field(spend, 'overallLimit')]),
    planName: firstStr([field(planInfo, 'planName')]),
    planPrice: firstStr([field(planInfo, 'price')]),
    includedAmountCents: firstNum([field(planInfo, 'includedAmountCents')]),
    models: [],
    catalog: [],
    autoBucketModels: stringList(field(period, 'autoBucketModels')),
    displayMessage: firstStr([field(period, 'displayMessage')]),
    remainingBonus: firstBool([field(planUsage, 'remainingBonus')]),
    bonusTooltip: firstStr([field(planUsage, 'bonusTooltip')]),
    membershipType: firstStr([field(stripe, 'membershipType'), field(summary, 'membershipType')]),
    subscriptionStatus: firstStr([field(stripe, 'subscriptionStatus')]),
    name: firstStr([field(me, 'name')]),
    daily: [],
  }
}

export function modelsFromPayload(payload: unknown): ModelUse[] {
  if (!isRecord(payload)) return []
  const rows = payload.aggregations
  if (!Array.isArray(rows)) return []
  const models: ModelUse[] = []
  for (const row of rows) {
    if (!isRecord(row)) continue
    const model = str(field(row, 'modelIntent'))
    if (!model) continue
    models.push({
      model,
      inputTokens: num(field(row, 'inputTokens')),
      outputTokens: num(field(row, 'outputTokens')),
      cacheWriteTokens: num(field(row, 'cacheWriteTokens')),
      cacheReadTokens: num(field(row, 'cacheReadTokens')),
      cents: num(field(row, 'totalCents')),
      requests: num(field(row, 'requestCost')),
    })
  }
  return models.sort((left, right) => (right.cents ?? 0) - (left.cents ?? 0) || (right.requests ?? 0) - (left.requests ?? 0))
}

const CHOICE_FEATURES = ['composer', 'toolCallComposer', 'chat', 'cmdK', 'warmComposer', 'fastApply', 'contextChat', 'interpreterChat', 'slashEdit', 'promptHook', 'bugBot']

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => (typeof item === 'string' && item.trim() ? [item.trim()] : []))
}

function selectionId(record: Record<string, unknown> | null): string | null {
  return str(field(record, 'modelId'))
}

function featureIntent(details: Record<string, unknown> | null): string | null {
  if (!details) return null
  for (const key of CHOICE_FEATURES) {
    const intent = str(field(child(details, key), 'modelIntent'))
    if (intent) return intent
  }
  return null
}

/** Counts Auto versus a model the user picked, from raw usage events. */
export function choiceCountsFromEvents(payload: unknown, autoBucket: string[]): Map<string, { auto: number; user: number }> {
  const counts = new Map<string, { auto: number; user: number }>()
  if (!isRecord(payload)) return counts
  const events = field(payload, 'usageEvents')
  if (!Array.isArray(events)) return counts
  for (const event of events) {
    if (!isRecord(event)) continue
    const details = child(event, 'details')
    const requested = selectionId(child(details, 'requestedModelSelection')) || featureIntent(details)
    const effective =
      str(field(details, 'routedModel')) || selectionId(child(details, 'effectiveModelSelection')) || featureIntent(details)
    const target = (effective || requested || '').trim()
    if (!target) continue
    const asked = (requested || target).trim()
    const current = counts.get(target.toLowerCase()) ?? { auto: 0, user: 0 }
    if (isAutoModelName(asked, autoBucket)) current.auto += 1
    else current.user += 1
    counts.set(target.toLowerCase(), current)
  }
  return counts
}

export function catalogFromPayload(payload: unknown): CatalogModel[] {
  if (!isRecord(payload) || !Array.isArray(payload.models)) return []
  const catalog: CatalogModel[] = []
  const seen = new Set<string>()
  for (const row of payload.models) {
    if (!isRecord(row) || row.isHidden === true || row.is_hidden === true) continue
    const name = str(field(row, 'name'))
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const aliases = [name, str(field(row, 'clientDisplayName')), str(field(row, 'serverModelName')), str(field(row, 'inputboxShortModelName'))]
    for (const listName of ['legacySlugs', 'idAliases'] as const) {
      const list = row[listName] ?? row[snake(listName)]
      if (!Array.isArray(list)) continue
      for (const item of list) {
        const alias = str(item)
        if (alias) aliases.push(alias)
      }
    }
    catalog.push({
      name,
      label: str(field(row, 'clientDisplayName')) || name,
      purpose: purposeOf(row),
      aliases: [...new Set(aliases.filter((alias): alias is string => Boolean(alias)))],
    })
  }
  return catalog.sort((left, right) => left.label.localeCompare(right.label))
}

function purposeOf(model: Record<string, unknown>): string {
  const tagline = plainText(str(field(model, 'tagline')))
  if (tagline) return tagline
  const tooltip = child(model, 'tooltipData')
  const written = plainText(
    [str(field(tooltip, 'primaryText')), str(field(tooltip, 'secondaryText'))].filter(Boolean).join(' '),
  )
  if (written) return written
  const markdown = plainText(str(field(tooltip, 'markdownContent')))
  if (markdown) return markdown
  const bits: string[] = []
  if (model.supportsAgent === true || model.supports_agent === true) bits.push('Agent')
  if (model.supportsPlanMode === true || model.supports_plan_mode === true) bits.push('Plan')
  if (model.supportsThinking === true || model.supports_thinking === true) bits.push('Thinking')
  if (model.isChatOnly === true || model.is_chat_only === true) bits.push('Chat')
  if (model.supportsCmdK === true || model.supports_cmd_k === true || model.onlySupportsCmdK === true || model.only_supports_cmd_k === true) {
    bits.push('Inline edit')
  }
  if (model.isRecommendedForBackgroundComposer === true || model.is_recommended_for_background_composer === true) {
    bits.push('Cloud agent')
  }
  if (model.supportsImages === true || model.supports_images === true) bits.push('Images')
  if (model.supportsMaxMode === true || model.supports_max_mode === true) bits.push('Max mode')
  return bits.length ? bits.join(', ') : 'General model'
}

export function dailyFromPayload(payload: unknown): DailyUse[] {
  if (!isRecord(payload)) return []
  const rows = payload.dailySpend ?? payload.daily_spend
  if (!Array.isArray(rows)) return []
  const totals = new Map<string, { cents: number; models: Map<string, number> }>()
  for (const row of rows) {
    if (!isRecord(row)) continue
    const day = dayKey(row.day)
    const cents = num(row.spendCents ?? row.spend_cents)
    if (!day || cents == null) continue
    const current = totals.get(day) ?? { cents: 0, models: new Map<string, number>() }
    current.cents += cents
    const model = str(row.category ?? row.model)
    if (model) current.models.set(model, (current.models.get(model) ?? 0) + cents)
    totals.set(day, current)
  }
  return [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([day, value]) => ({
      day,
      cents: value.cents,
      models: [...value.models.entries()]
        .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
        .map(([model, cents]) => ({ model, cents })),
    }))
}

function dayKey(value: unknown): string | null {
  const iso = parseCycleDate(value)
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function snapshotFrom(parsed: ParsedUsage, error: string | null): UsageSnapshot {
  return {
    billingCycleStart: parsed.billingCycleStart,
    billingCycleEnd: parsed.billingCycleEnd,
    periodKind: parsed.periodKind,
    totalPercentUsed: parsed.totalPercentUsed,
    autoPercentUsed: parsed.autoPercentUsed,
    apiPercentUsed: parsed.apiPercentUsed,
    includedSpendCents: parsed.includedSpendCents,
    limitCents: parsed.limitCents,
    remainingCents: parsed.remainingCents,
    totalSpendCents: parsed.totalSpendCents,
    bonusSpendCents: parsed.bonusSpendCents,
    autoSpendCents: parsed.autoSpendCents,
    apiSpendCents: parsed.apiSpendCents,
    autoLimitCents: parsed.autoLimitCents,
    apiLimitCents: parsed.apiLimitCents,
    onDemandUsedCents: parsed.onDemandUsedCents,
    onDemandLimitCents: parsed.onDemandLimitCents,
    pooledUsedCents: parsed.pooledUsedCents,
    pooledLimitCents: parsed.pooledLimitCents,
    overallUsedCents: parsed.overallUsedCents,
    overallLimitCents: parsed.overallLimitCents,
    planName: parsed.planName,
    planPrice: parsed.planPrice,
    includedAmountCents: parsed.includedAmountCents,
    models: parsed.models,
    catalog: parsed.catalog,
    autoBucketModels: parsed.autoBucketModels,
    displayMessage: parsed.displayMessage,
    remainingBonus: parsed.remainingBonus,
    bonusTooltip: parsed.bonusTooltip,
    membershipType: parsed.membershipType,
    subscriptionStatus: parsed.subscriptionStatus,
    daily: parsed.daily,
    currentPeriodCents: null,
    previousPeriodCents: null,
    fetchedAt: new Date().toISOString(),
    error,
  }
}

async function loadCycle(accessToken: string): Promise<{ start: string | null; end: string | null }> {
  try {
    const payload = await cursorFetch(
      'https://api2.cursor.sh/aiserver.v1.DashboardService/GetMonthlyBillingCycle',
      accessToken,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
        },
        body: '{}',
      },
    )
    if (!isRecord(payload)) return { start: null, end: null }
    return {
      start: parseCycleDate(field(payload, 'startDateEpochMillis')),
      end: parseCycleDate(field(payload, 'endDateEpochMillis')),
    }
  } catch {
    return { start: null, end: null }
  }
}

async function loadCatalog(accessToken: string): Promise<CatalogModel[]> {
  try {
    const payload = await cursorFetch('https://api2.cursor.sh/aiserver.v1.AiService/AvailableModels', accessToken, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
      },
      body: JSON.stringify({ includeLongContextModels: true }),
    })
    return catalogFromPayload(payload)
  } catch {
    return []
  }
}

async function loadModels(accessToken: string, start: string | null, end: string | null): Promise<ModelUse[]> {
  if (!start || !end) return []
  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return []
  try {
    const payload = await cursorFetch(
      'https://api2.cursor.sh/aiserver.v1.DashboardService/GetAggregatedUsageEvents',
      accessToken,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
        },
        body: JSON.stringify({ startDate: String(startMs), endDate: String(endMs) }),
      },
    )
    return modelsFromPayload(payload)
  } catch {
    return []
  }
}

async function loadChoiceCounts(
  accessToken: string,
  start: string | null,
  end: string | null,
  autoBucket: string[],
): Promise<Map<string, { auto: number; user: number }>> {
  const totals = new Map<string, { auto: number; user: number }>()
  if (!start || !end) return totals
  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return totals
  for (let page = 1; page <= 4; page += 1) {
    try {
      const payload = await cursorFetch(
        'https://api2.cursor.sh/aiserver.v1.DashboardService/GetFilteredUsageEvents',
        accessToken,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Connect-Protocol-Version': '1',
          },
          body: JSON.stringify({
            teamId: 0,
            startDate: String(startMs),
            endDate: String(endMs),
            page,
            pageSize: 100,
          }),
        },
      )
      const pageCounts = choiceCountsFromEvents(payload, autoBucket)
      for (const [key, value] of pageCounts) {
        const current = totals.get(key) ?? { auto: 0, user: 0 }
        current.auto += value.auto
        current.user += value.user
        totals.set(key, current)
      }
      if (!isRecord(payload)) break
      const events = field(payload, 'usageEvents')
      const count = Array.isArray(events) ? events.length : 0
      const total = num(field(payload, 'totalUsageEventsCount'))
      if (count < 100 || (total != null && page * 100 >= total)) break
    } catch {
      break
    }
  }
  return totals
}

async function loadDaily(accessToken: string, start: string | null, end: string | null): Promise<DailyUse[]> {
  if (!start || !end) return []
  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return []
  try {
    const payload = await cursorFetch(
      'https://api2.cursor.sh/aiserver.v1.DashboardService/GetDailySpendByCategory',
      accessToken,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
        },
        body: JSON.stringify({
          periodStartMs: String(startMs),
          periodEndMs: String(endMs),
          groupBy: 'SPEND_GROUP_BY_CATEGORY_MODEL',
          spendType: 'SPEND_TYPE_ALL',
        }),
      },
    )
    return dailyFromPayload(payload)
  } catch {
    return []
  }
}

async function cursorFetch(url: string, accessToken: string, init?: RequestInit): Promise<unknown> {
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)
  const cookie = sessionCookie(accessToken)
  if (cookie) headers.set('Cookie', cookie)
  if (!headers.has('Origin')) headers.set('Origin', 'https://cursor.com')
  const response = await fetch(url, {
    ...init,
    headers,
    signal: AbortSignal.timeout(15000),
  })
  const body = await response.text()
  if (!response.ok) throw new HttpError(response.status, body)
  if (!body.trim()) return {}
  try {
    return JSON.parse(body) as unknown
  } catch {
    throw new HttpError(response.status, 'Cursor returned a response that was not JSON.')
  }
}

async function loadPayloads(accessToken: string): Promise<{
  period: unknown
  summary: unknown
  stripe: unknown
  me: unknown
  plan: unknown
  errors: Error[]
}> {
  const jobs = [
    cursorFetch('https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage', accessToken, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
      },
      body: '{}',
    }),
    cursorFetch('https://cursor.com/api/usage-summary', accessToken),
    cursorFetch('https://cursor.com/api/auth/stripe', accessToken),
    cursorFetch('https://cursor.com/api/auth/me', accessToken),
    cursorFetch('https://api2.cursor.sh/aiserver.v1.DashboardService/GetPlanInfo', accessToken, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
      },
      body: '{}',
    }),
  ]
  const settled = await Promise.allSettled(jobs)
  const errors = settled.flatMap((result) => (result.status === 'rejected' ? [asError(result.reason)] : []))
  const value = (index: number): unknown => {
    const result = settled[index]
    return result?.status === 'fulfilled' ? result.value : null
  }
  return {
    period: value(0),
    summary: value(1),
    stripe: value(2),
    me: value(3),
    plan: value(4),
    errors,
  }
}

function asError(reason: unknown): Error {
  return reason instanceof Error ? reason : new Error('Cursor usage request failed.')
}

export function interpretLoginStatus(status: number | null): 'ok' | 'rejected' | 'unreachable' {
  if (status == null) return 'unreachable'
  if (status === 401 || status === 403) return 'rejected'
  if (status >= 200 && status < 300) return 'ok'
  if (status === 408 || status === 429 || status >= 500) return 'unreachable'
  return 'rejected'
}

const expiredLogin = 'That saved login has expired. Sign in to that account and save it again.'
const unreachableLogin = 'Cursor could not be reached to check that saved login. This window was left unchanged.'

async function loginStatus(accessToken: string): Promise<number | null> {
  try {
    await cursorFetch('https://cursor.com/api/auth/me', accessToken)
    return 200
  } catch (error) {
    if (error instanceof HttpError) return error.status
    return null
  }
}

async function refreshedTokens(
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string } | 'rejected' | 'unreachable'> {
  try {
    const next = await refreshAccessToken(refreshToken)
    return next ?? 'rejected'
  } catch {
    return 'unreachable'
  }
}

export async function ensureSavedLogin(auth: Record<string, string>): Promise<Record<string, string>> {
  const accessToken = auth['cursorAuth/accessToken'] || ''
  const refreshToken = auth['cursorAuth/refreshToken'] || ''
  if (!accessToken || !refreshToken) throw new Error('That saved account has no login to switch to.')

  let current = auth
  let refreshed = false
  const refresh = async (): Promise<void> => {
    const next = await refreshedTokens(current['cursorAuth/refreshToken'] || '')
    if (next === 'unreachable') throw new Error(unreachableLogin)
    if (next === 'rejected') throw new Error(expiredLogin)
    current = {
      ...current,
      'cursorAuth/accessToken': next.accessToken,
      'cursorAuth/refreshToken': next.refreshToken,
    }
    refreshed = true
  }

  if (tokenExpired(accessToken)) await refresh()
  let verdict = interpretLoginStatus(await loginStatus(current['cursorAuth/accessToken'] || ''))
  if (verdict === 'rejected' && !refreshed) {
    await refresh()
    verdict = interpretLoginStatus(await loginStatus(current['cursorAuth/accessToken'] || ''))
  }
  if (verdict === 'rejected') throw new Error(expiredLogin)
  if (verdict === 'unreachable') throw new Error(unreachableLogin)
  return current
}

async function refreshAccessToken(
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string } | null> {
  const response = await fetch('https://api2.cursor.sh/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: CURSOR_CLIENT_ID,
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) return null
  const data = (await response.json()) as Record<string, unknown>
  const accessToken = typeof data.access_token === 'string' ? data.access_token : null
  if (!accessToken) return null
  return {
    accessToken,
    refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : refreshToken,
  }
}

function authRejected(errors: Error[]): boolean {
  return errors.some((error) => error instanceof HttpError && (error.status === 401 || error.status === 403))
}

async function usageForAuth(auth: Record<string, string>): Promise<{
  snapshot: UsageSnapshot
  auth: Record<string, string>
  parsed: ParsedUsage
}> {
  const accessToken = auth['cursorAuth/accessToken'] || ''
  if (!accessToken) throw new Error('Cursor is not signed in, so usage cannot be loaded.')
  let current = auth
  const refreshed = async (token: string): Promise<void> => {
    if (!token) return
    const next = await refreshAccessToken(token)
    if (!next) return
    current = {
      ...current,
      'cursorAuth/accessToken': next.accessToken,
      'cursorAuth/refreshToken': next.refreshToken,
    }
  }
  if (tokenExpired(accessToken)) await refreshed(current['cursorAuth/refreshToken'] || '')
  let payloads = await loadPayloads(current['cursorAuth/accessToken'] || accessToken)
  if (authRejected(payloads.errors) && !payloads.period && !payloads.summary) {
    await refreshed(current['cursorAuth/refreshToken'] || '')
    payloads = await loadPayloads(current['cursorAuth/accessToken'] || accessToken)
  }
  const parsed = usageFromPayloads(payloads)
  if (!parsed.billingCycleStart || !parsed.billingCycleEnd) {
    const cycle = await loadCycle(current['cursorAuth/accessToken'] || accessToken)
    parsed.billingCycleStart = parsed.billingCycleStart ?? cycle.start
    parsed.billingCycleEnd = parsed.billingCycleEnd ?? cycle.end
    parsed.periodKind = periodKind(parsed.billingCycleStart, parsed.billingCycleEnd)
  }
  const token = current['cursorAuth/accessToken'] || accessToken
  const [models, catalog] = await Promise.all([
    loadModels(token, parsed.billingCycleStart, parsed.billingCycleEnd),
    loadCatalog(token),
  ])
  const mixed = (parsed.autoSpendCents ?? 0) > 0 && (parsed.apiSpendCents ?? 0) > 0
  const counts = mixed
    ? await loadChoiceCounts(token, parsed.billingCycleStart, parsed.billingCycleEnd, parsed.autoBucketModels)
    : new Map<string, { auto: number; user: number }>()
  parsed.models = models.map((model) => ({
    ...model,
    chosen: modelChoice({
      model: model.model,
      autoBucket: parsed.autoBucketModels,
      autoCents: parsed.autoSpendCents,
      apiCents: parsed.apiSpendCents,
      counts: counts.get(model.model.trim().toLowerCase()) ?? null,
    }),
  }))
  parsed.catalog = catalog
  parsed.daily = await loadDaily(
    current['cursorAuth/accessToken'] || accessToken,
    parsed.billingCycleStart,
    parsed.billingCycleEnd,
  )
  const hasData =
    parsed.totalPercentUsed != null ||
    parsed.billingCycleStart != null ||
    parsed.membershipType != null ||
    parsed.planName != null ||
    parsed.models.length > 0 ||
    parsed.name != null
  const error = hasData ? null : (payloads.errors[0]?.message ?? 'Cursor did not return usage for this account.')
  return { snapshot: snapshotFrom(parsed, error), auth: current, parsed }
}

export async function profileForAccessToken(accessToken: string): Promise<{
  email: string
  name: string | null
  membershipType: string | null
  subscriptionStatus: string | null
}> {
  const [meResult, stripeResult] = await Promise.allSettled([
    cursorFetch('https://cursor.com/api/auth/me', accessToken),
    cursorFetch('https://cursor.com/api/auth/stripe', accessToken),
  ])
  const me = meResult.status === 'fulfilled' && isRecord(meResult.value) ? meResult.value : {}
  const stripe = stripeResult.status === 'fulfilled' && isRecord(stripeResult.value) ? stripeResult.value : {}
  const email = str(me.email) || emailFromToken(accessToken)
  if (!email) throw new Error('Cursor did not share an email for that web login.')
  return {
    email,
    name: str(me.name),
    membershipType: str(stripe.membershipType),
    subscriptionStatus: str(stripe.subscriptionStatus),
  }
}

export async function inspectUsage(auth: Record<string, string>): Promise<UsageSnapshot> {
  const result = await usageForAuth(auth)
  if (result.auth['cursorAuth/accessToken'] !== auth['cursorAuth/accessToken']) syncLiveTokens(result.auth)
  return result.snapshot
}

export async function refreshUsage(accountId: string): Promise<UsageSnapshot> {
  const secret = readSecret(accountId)
  const accessToken = secret?.auth['cursorAuth/accessToken']
  if (!secret || !accessToken) {
    throw new Error('This account has no saved login. Save it again while Cursor is signed in to it.')
  }
  const result = await usageForAuth(secret.auth)
  if (result.auth['cursorAuth/accessToken'] !== accessToken) {
    writeSecret(accountId, result.auth)
    syncLiveTokens(result.auth)
  }
  writeUsage(accountId, result.snapshot)
  recordSpend(accountId, result.parsed.daily)
  if (result.parsed.name || result.parsed.membershipType || result.parsed.subscriptionStatus) {
    const account = readAccountRecords().find((item) => item.id === accountId)
    if (account) {
      updateAccount(accountId, {
        name: result.parsed.name ?? account.name,
        membershipType: result.parsed.membershipType ?? account.membershipType,
        subscriptionStatus: result.parsed.subscriptionStatus ?? account.subscriptionStatus,
      })
    }
  }
  return result.snapshot
}

export async function refreshAllUsage(): Promise<void> {
  for (const account of readAccountRecords()) {
    await refreshUsage(account.id)
  }
}
