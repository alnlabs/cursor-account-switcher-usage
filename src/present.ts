import {
  chatBlock,
  formatDate,
  formatDay,
  formatDaysLeft,
  formatFetched,
  modelJobs,
  formatMonth,
  descriptionParts,
  formatPercent,
  allowanceBar,
  plainText,
  formatPeriodKind,
  formatSpend,
  formatTokens,
  formatUsdFromCents,
  modelChoice,
  planLabel,
  shareOfPeak,
} from './format.ts'
import { byRoomLeft } from './room.ts'
import type { AccountList, AccountRecord, CatalogModel, DailyUse, DeskAccount, DeskState, ModelUse, UsageSnapshot } from './types.ts'
import type { ModelChoice } from './format.ts'

function usageBreakdown(daily: DailyUse[] | undefined): Pick<DeskAccount, 'daily' | 'months'> {
  const points = daily ?? []
  const peak = points.reduce((highest, point) => Math.max(highest, point.cents), 0)
  const months = new Map<string, number>()
  for (const point of points) {
    const month = point.day.slice(0, 7)
    months.set(month, (months.get(month) ?? 0) + point.cents)
  }
  return {
    daily: points.map((point) => ({
      label: formatDay(point.day),
      amount: formatUsdFromCents(point.cents),
      share: peak > 0 && point.cents > 0 ? Math.max(8, Math.round((point.cents / peak) * 100)) : 0,
      models: (point.models ?? [])
        .map((model) => `${model.model} ${formatUsdFromCents(model.cents)}`)
        .join(' · '),
    })),
    months: [...months.entries()].map(([month, cents]) => ({
      label: formatMonth(month),
      amount: formatUsdFromCents(cents),
    })),
  }
}

function moneyOf(used: number | null, limit: number | null): string | null {
  if (used == null && limit == null) return null
  if (used != null && limit != null) return `${formatUsdFromCents(used)} of ${formatUsdFromCents(limit)}`
  if (used != null) return formatUsdFromCents(used)
  return formatUsdFromCents(limit)
}

function modelKey(value: string): string {
  return value.trim().toLowerCase()
}

function rowChoice(name: string, stored: ModelChoice | null | undefined, usage: UsageSnapshot | null): ModelChoice | null {
  if (stored) return stored
  return modelChoice({
    model: name,
    autoBucket: usage?.autoBucketModels ?? [],
    autoCents: usage?.autoSpendCents ?? null,
    apiCents: usage?.apiSpendCents ?? null,
  })
}

function modelRows(
  usage: UsageSnapshot | null,
): Array<{ model: string; detail: string; purpose: string; parts: ReturnType<typeof descriptionParts>; jobs: string[]; used: boolean; share: number; chosen: ModelChoice | null }> {
  const used = new Map<string, { name: string; detail: string; cents: number; requests: number; order: number; chosen: ModelChoice | null }>()
  for (const [index, model] of (usage?.models ?? []).entries()) {
    used.set(modelKey(model.model), {
      name: model.model,
      detail: modelDetail(model),
      cents: model.cents ?? 0,
      requests: model.requests ?? 0,
      order: index,
      chosen: model.chosen ?? null,
    })
  }
  for (const day of usage?.daily ?? []) {
    for (const model of day.models ?? []) {
      const key = modelKey(model.model)
      if (used.has(key)) continue
      used.set(key, { name: model.model, detail: formatUsdFromCents(model.cents), cents: model.cents, requests: 0, order: used.size, chosen: null })
    }
  }
  const rows: Array<{
    model: string
    detail: string
    purpose: string
    parts: ReturnType<typeof descriptionParts>
    jobs: string[]
    used: boolean
    cents: number
    requests: number
    order: number
    chosen: ModelChoice | null
  }> = []
  const matched = new Set<string>()
  for (const entry of usage?.catalog ?? []) {
    const hit = catalogHit(entry, used)
    if (hit) matched.add(hit)
    const spend = hit ? used.get(hit) : undefined
    rows.push({
      model: entry.label,
      detail: spend?.detail ?? '',
      purpose: plainText(entry.purpose),
      parts: descriptionParts(entry.purpose),
      jobs: modelJobs(entry.label, plainText(entry.purpose)),
      used: Boolean(spend),
      cents: spend?.cents ?? 0,
      requests: spend?.requests ?? 0,
      order: spend?.order ?? 10_000,
      chosen: spend ? rowChoice(spend.name, spend.chosen, usage) : null,
    })
  }
  for (const [key, spend] of used) {
    if (matched.has(key)) continue
    rows.push({
      model: spend.name,
      detail: spend.detail,
      purpose: 'Used this period',
      parts: descriptionParts('Used this period'),
      jobs: modelJobs(spend.name, 'Used this period'),
      used: true,
      cents: spend.cents,
      requests: spend.requests,
      order: spend.order,
      chosen: rowChoice(spend.name, spend.chosen, usage),
    })
  }
  const peakCents = rows.reduce((highest, row) => Math.max(highest, row.cents), 0)
  const peakRequests = rows.reduce((highest, row) => Math.max(highest, row.requests), 0)
  const byRequests = peakCents <= 0
  const peak = byRequests ? peakRequests : peakCents
  return rows
    .sort((left, right) => Number(right.used) - Number(left.used) || left.order - right.order || left.model.localeCompare(right.model))
    .map(({ model, detail, purpose, parts, jobs, used: wasUsed, cents, requests, chosen }) => ({
      model,
      detail,
      purpose,
      parts,
      jobs,
      used: wasUsed,
      share: shareOfPeak(byRequests ? requests : cents, peak),
      chosen: wasUsed ? chosen : null,
    }))
}

function catalogHit(
  entry: CatalogModel,
  used: Map<string, { name: string; detail: string; cents: number; requests: number; order: number; chosen: ModelChoice | null }>,
): string | undefined {
  return [entry.name, entry.label, ...entry.aliases].map(modelKey).find((key) => used.has(key))
}

function modelDetail(model: ModelUse): string {
  const parts: string[] = []
  if (model.inputTokens != null) parts.push(`In ${formatTokens(model.inputTokens)}`)
  if (model.outputTokens != null) parts.push(`Out ${formatTokens(model.outputTokens)}`)
  if (model.cacheReadTokens != null || model.cacheWriteTokens != null) {
    parts.push(`Cache ${formatTokens((model.cacheReadTokens ?? 0) + (model.cacheWriteTokens ?? 0))}`)
  }
  if (model.cents != null) parts.push(formatUsdFromCents(model.cents))
  if (model.requests != null) parts.push(`${formatTokens(model.requests)} requests`)
  return parts.join(' · ') || 'Used this period'
}

function allowanceNote(usage: UsageSnapshot | null, saved: boolean): string | null {
  if (!saved) return 'Not saved yet. Save it to switch back to this login later.'
  if (usage?.remainingCents === 0 && usage.limitCents != null) {
    if (usage.bonusSpendCents != null && usage.bonusSpendCents > 0) {
      return `The included allowance is used up. The ${formatUsdFromCents(usage.bonusSpendCents)} bonus is extra, so the total can be higher.`
    }
    return 'The included allowance is used up.'
  }
  return usage?.displayMessage ?? null
}

function blockCopy(usage: UsageSnapshot | null, pending: string | null): Pick<DeskAccount, 'blockTitle' | 'blockDetail'> {
  if (pending) return { blockTitle: pending, blockDetail: pending }
  const block = chatBlock({
    percentUsed: usage?.totalPercentUsed ?? null,
    onDemandLimitCents: usage?.onDemandLimitCents ?? null,
    resets: formatDate(usage?.billingCycleEnd ?? null),
  })
  return { blockTitle: block.title, blockDetail: block.detail }
}

function barShares(usage: UsageSnapshot | null): Pick<DeskAccount, 'totalPercent' | 'planPercent' | 'bonusPercent' | 'planFill'> {
  const bar = allowanceBar(
    usage?.includedSpendCents ?? null,
    usage?.limitCents ?? null,
    usage?.bonusSpendCents ?? null,
    usage?.totalPercentUsed ?? null,
  )
  return { totalPercent: bar.total, planPercent: bar.plan, bonusPercent: bar.bonus, planFill: bar.planFill }
}

function cardFrom(
  account: Pick<AccountRecord, 'id' | 'label' | 'email' | 'name' | 'membershipType' | 'subscriptionStatus'>,
  usage: UsageSnapshot | null,
  active: boolean,
  saved: boolean,
  busy: boolean,
): DeskAccount {
  const loading = busy && !usage
  const plan = usage?.planName?.trim()
    ? planLabel(usage.planName)
    : planLabel(usage?.membershipType || account.membershipType)
  const status = planLabel(usage?.subscriptionStatus || account.subscriptionStatus)
  const pending = loading ? 'Loading…' : null
  return {
    id: account.id,
    label: account.label,
    email: account.email,
    name: account.name,
    plan,
    status: status === 'Unknown plan' ? 'Status unknown' : status,
    active,
    periodLabel: formatPeriodKind(usage?.periodKind ?? null),
    periodStart: pending ?? formatDate(usage?.billingCycleStart ?? null),
    periodEnd: pending ?? formatDate(usage?.billingCycleEnd ?? null),
    daysLeft: pending ?? formatDaysLeft(usage?.billingCycleEnd ?? null),
    ...barShares(usage),
    quotaPercent: usage?.totalPercentUsed ?? null,
    autoPercent: usage?.autoPercentUsed ?? null,
    apiPercent: usage?.apiPercentUsed ?? null,
    onDemandPercent:
      usage?.onDemandUsedCents != null && usage.onDemandLimitCents != null && usage.onDemandLimitCents > 0
        ? Math.min(100, (usage.onDemandUsedCents / usage.onDemandLimitCents) * 100)
        : null,
    totalLabel: pending ?? formatPercent(usage?.totalPercentUsed ?? null),
    autoLabel: pending ?? formatPercent(usage?.autoPercentUsed ?? null),
    apiLabel: pending ?? formatPercent(usage?.apiPercentUsed ?? null),
    includedUsed: pending ?? formatUsdFromCents(usage?.includedSpendCents ?? null),
    includedLimit: pending ?? formatUsdFromCents(usage?.limitCents ?? null),
    remainingLabel: pending ?? formatUsdFromCents(usage?.remainingCents ?? null),
    remainingCents: usage?.remainingCents ?? null,
    currentSpend: pending ?? formatUsdFromCents(usage?.currentPeriodCents ?? null),
    previousSpend: usage?.previousPeriodCents == null ? null : formatUsdFromCents(usage.previousPeriodCents),
    totalSpend: pending ?? formatUsdFromCents(usage?.totalSpendCents ?? null),
    bonus: pending ?? formatUsdFromCents(usage?.bonusSpendCents ?? null),
    autoSpend: pending ?? formatUsdFromCents(usage?.autoSpendCents ?? null),
    apiSpend: pending ?? formatUsdFromCents(usage?.apiSpendCents ?? null),
    price: pending ?? (usage?.planPrice?.trim() || '—'),
    allowance: pending ?? formatUsdFromCents(usage?.includedAmountCents ?? usage?.limitCents ?? null),
    pooledLabel: pending ?? moneyOf(usage?.pooledUsedCents ?? null, usage?.pooledLimitCents ?? null),
    overallLabel: pending ?? moneyOf(usage?.overallUsedCents ?? null, usage?.overallLimitCents ?? null),
    onDemandUsed: pending ?? formatUsdFromCents(usage?.onDemandUsedCents ?? null),
    onDemandLimit: pending ?? formatUsdFromCents(usage?.onDemandLimitCents ?? null),
    models: modelRows(usage),
    spendLabel: pending ?? formatSpend(usage?.includedSpendCents ?? null, usage?.limitCents ?? null),
    ...usageBreakdown(usage?.daily),
    onDemandLabel:
      pending ??
      (usage?.onDemandUsedCents == null && usage?.onDemandLimitCents == null
        ? 'On-demand not reported'
        : usage?.onDemandLimitCents == null
          ? `${formatUsdFromCents(usage?.onDemandUsedCents ?? null)} on-demand`
          : `${formatUsdFromCents(usage?.onDemandUsedCents ?? null)} of ${formatUsdFromCents(usage.onDemandLimitCents)} on-demand`),
    message: pending ?? allowanceNote(usage, saved),
    ...blockCopy(usage, pending),
    error: usage?.error ?? null,
    fetchedAt: pending ?? formatFetched(usage?.fetchedAt ?? null),
    saved,
  }
}

export function toDeskState(
  list: AccountList,
  extras: { notice: string | null; busy: boolean; liveUsage?: UsageSnapshot | null; picks?: string[]; modelMode?: 'auto' | 'manual' },
): DeskState {
  const accounts = list.accounts.map((account) =>
    cardFrom(account, account.usage, account.active, true, extras.busy && account.active && !account.usage),
  )
  const email = list.current.email?.trim() || ''
  const alreadySaved = email
    ? accounts.some((account) => account.email.toLowerCase() === email.toLowerCase())
    : false
  if (list.current.loggedIn && email && !alreadySaved) {
    const local = email.split('@')[0] || email
    accounts.unshift(
      cardFrom(
        {
          id: list.current.accountId || local,
          label: local,
          email,
          name: null,
          membershipType: extras.liveUsage?.membershipType || list.current.membershipType,
          subscriptionStatus: extras.liveUsage?.subscriptionStatus || list.current.subscriptionStatus,
        },
        extras.liveUsage ?? null,
        true,
        false,
        extras.busy && !extras.liveUsage,
      ),
    )
  }
  return {
    room: byRoomLeft(accounts).map((account) => ({
      id: account.id,
      label: account.label,
      email: account.email,
      remainingLabel: account.remainingLabel,
      usedLabel: account.totalLabel,
      active: account.active,
    })),
    currentEmail: list.current.email,
    currentPlan: planLabel(extras.liveUsage?.membershipType || list.current.membershipType),
    loggedIn: list.current.loggedIn,
    notice: extras.notice,
    busy: extras.busy,
    readError: list.current.readError,
    accounts,
    picks: extras.picks ?? [],
    modelMode: extras.modelMode === 'manual' ? 'manual' : 'auto',
  }
}
