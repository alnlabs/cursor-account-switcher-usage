export interface AllowanceWatch {
  id: string
  label: string
  email: string
  percent: number | null
  active: boolean
  periodEnd: string | null
  onDemandCents: number | null
  saved: boolean
}

export interface AllowanceWarning {
  id: string
  label: string
  email: string
  percent: number
  active: boolean
  periodEnd: string | null
  onDemand: boolean
  key: string
}

export function warningThreshold(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 80
  return Math.min(100, Math.max(1, value))
}

export function allowanceWarnings(accounts: readonly AllowanceWatch[], threshold: number): AllowanceWarning[] {
  const limit = warningThreshold(threshold)
  const warnings: AllowanceWarning[] = []
  for (const account of accounts) {
    if (!account.saved || account.percent == null || !Number.isFinite(account.percent) || account.percent < limit) continue
    warnings.push({
      id: account.id,
      label: account.label,
      email: account.email,
      percent: account.percent,
      active: account.active,
      periodEnd: account.periodEnd,
      onDemand: (account.onDemandCents ?? 0) > 0,
      key: `${account.id}:${account.periodEnd ?? 'open'}`,
    })
  }
  return warnings.sort((left, right) => right.percent - left.percent || left.label.localeCompare(right.label))
}

export function statusLine(email: string | null, warnings: readonly AllowanceWarning[]): { text: string; tooltip: string } {
  if (!email) return { text: '$(account) Not signed in', tooltip: 'Open the Cursor account dashboard' }
  const current = warnings.find((warning) => warning.active)
  const others = warnings.filter((warning) => !warning.active)
  const detail = warnings
    .map((warning) => `${warning.label} is at ${Math.round(warning.percent)}%${warning.onDemand ? ' with on-demand spend' : ''}.`)
    .join(' ')
  if (current) {
    return {
      text: `$(warning) Using ${email} · ${Math.round(current.percent)}%`,
      tooltip: detail,
    }
  }
  if (others.length) {
    return {
      text: `$(pass-filled) Using ${email} · ${others.length} near limit`,
      tooltip: detail,
    }
  }
  return { text: `$(pass-filled) Using ${email}`, tooltip: `Using ${email}. Open the account dashboard.` }
}
