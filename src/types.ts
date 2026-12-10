export interface AccountRecord {
  id: string
  label: string
  email: string
  name: string | null
  membershipType: string | null
  subscriptionStatus: string | null
  signUpType: string | null
  createdAt: string
  updatedAt: string
  lastSwitchedAt: string | null
}

export interface DailyUse {
  day: string
  cents: number
  models: Array<{ model: string; cents: number }>
}

export interface ModelUse {
  model: string
  inputTokens: number | null
  outputTokens: number | null
  cacheWriteTokens: number | null
  cacheReadTokens: number | null
  cents: number | null
  requests: number | null
  chosen?: 'auto' | 'user' | null
}

export interface CatalogModel {
  name: string
  label: string
  purpose: string
  aliases: string[]
}

export interface UsageSnapshot {
  billingCycleStart: string | null
  billingCycleEnd: string | null
  periodKind: 'week' | 'month' | 'custom' | null
  daily: DailyUse[]
  totalPercentUsed: number | null
  autoPercentUsed: number | null
  apiPercentUsed: number | null
  includedSpendCents: number | null
  limitCents: number | null
  remainingCents: number | null
  totalSpendCents: number | null
  bonusSpendCents: number | null
  autoSpendCents: number | null
  apiSpendCents: number | null
  autoLimitCents: number | null
  apiLimitCents: number | null
  onDemandUsedCents: number | null
  onDemandLimitCents: number | null
  pooledUsedCents: number | null
  pooledLimitCents: number | null
  overallUsedCents: number | null
  overallLimitCents: number | null
  planName: string | null
  planPrice: string | null
  includedAmountCents: number | null
  models: ModelUse[]
  catalog: CatalogModel[]
  autoBucketModels: string[]
  displayMessage: string | null
  remainingBonus: boolean | null
  bonusTooltip: string | null
  membershipType: string | null
  subscriptionStatus: string | null
  currentPeriodCents: number | null
  previousPeriodCents: number | null
  fetchedAt: string
  error: string | null
}

export interface ParsedUsage {
  billingCycleStart: string | null
  billingCycleEnd: string | null
  periodKind: 'week' | 'month' | 'custom' | null
  daily: DailyUse[]
  totalPercentUsed: number | null
  autoPercentUsed: number | null
  apiPercentUsed: number | null
  includedSpendCents: number | null
  limitCents: number | null
  remainingCents: number | null
  totalSpendCents: number | null
  bonusSpendCents: number | null
  autoSpendCents: number | null
  apiSpendCents: number | null
  autoLimitCents: number | null
  apiLimitCents: number | null
  onDemandUsedCents: number | null
  onDemandLimitCents: number | null
  pooledUsedCents: number | null
  pooledLimitCents: number | null
  overallUsedCents: number | null
  overallLimitCents: number | null
  planName: string | null
  planPrice: string | null
  includedAmountCents: number | null
  models: ModelUse[]
  catalog: CatalogModel[]
  autoBucketModels: string[]
  displayMessage: string | null
  remainingBonus: boolean | null
  bonusTooltip: string | null
  membershipType: string | null
  subscriptionStatus: string | null
  name: string | null
}

export interface AccountView extends AccountRecord {
  active: boolean
  usage: UsageSnapshot | null
}

export interface CurrentSession {
  email: string | null
  membershipType: string | null
  subscriptionStatus: string | null
  signUpType: string | null
  accountId: string | null
  loggedIn: boolean
  readError: string | null
}

export interface AccountList {
  accounts: AccountView[]
  current: CurrentSession
}

export interface DeskAccount {
  id: string
  label: string
  email: string
  name: string | null
  plan: string
  status: string
  active: boolean
  periodLabel: string
  periodStart: string
  periodEnd: string
  daysLeft: string
  totalPercent: number | null
  quotaPercent: number | null
  planPercent: number | null
  bonusPercent: number | null
  planFill: number | null
  autoPercent: number | null
  apiPercent: number | null
  onDemandPercent: number | null
  totalLabel: string
  autoLabel: string
  apiLabel: string
  includedUsed: string
  includedLimit: string
  remainingLabel: string
  remainingCents: number | null
  currentSpend: string
  previousSpend: string | null
  totalSpend: string
  bonus: string
  autoSpend: string
  apiSpend: string
  price: string
  allowance: string
  pooledLabel: string | null
  overallLabel: string | null
  onDemandUsed: string
  onDemandLimit: string
  spendLabel: string
  onDemandLabel: string
  models: Array<{
    model: string
    detail: string
    purpose: string
    parts: Array<{ kind: 'text' | 'strong' | 'em'; text: string }>
    jobs: string[]
    used: boolean
    share: number
    chosen: 'auto' | 'user' | null
  }>
  daily: Array<{ label: string; amount: string; share: number; models: string }>
  months: Array<{ label: string; amount: string }>
  message: string | null
  blockTitle: string
  blockDetail: string
  error: string | null
  fetchedAt: string
  saved: boolean
}

export interface RoomCard {
  id: string
  label: string
  email: string
  remainingLabel: string
  usedLabel: string
  active: boolean
}

export interface DeskState {
  accounts: DeskAccount[]
  room: RoomCard[]
  currentEmail: string | null
  currentPlan: string
  loggedIn: boolean
  notice: string | null
  busy: boolean
  readError: string | null
  modelMode: 'auto' | 'manual'
  picks: string[]
}
