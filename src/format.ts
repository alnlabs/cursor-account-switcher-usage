const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  free_trial: 'Free trial',
  pro: 'Pro',
  pro_plus: 'Pro+',
  ultra: 'Ultra',
  premium: 'Premium',
  business: 'Business',
  enterprise: 'Enterprise',
  unified_ultra: 'Ultra',
  hobby: 'Hobby',
}

export function planLabel(value: string | null | undefined): string {
  if (!value?.trim()) return 'Unknown plan'
  const key = value.trim().toLowerCase()
  const known = PLAN_LABELS[key]
  if (known) return known
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function parseCycleDate(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return fromEpoch(value)
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^\d+(\.\d+)?$/.test(trimmed)) return fromEpoch(Number(trimmed))
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString()
}

function fromEpoch(value: number): string | null {
  if (!Number.isFinite(value) || value <= 0) return null
  const milliseconds = value > 1e12 ? value : value * 1000
  const parsed = new Date(milliseconds)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString()
}

export function periodKind(
  start: string | null,
  end: string | null,
): 'week' | 'month' | 'custom' | null {
  if (!start || !end) return null
  const days = (new Date(end).getTime() - new Date(start).getTime()) / 86_400_000
  if (!Number.isFinite(days) || days <= 0) return null
  if (days <= 8) return 'week'
  if (days >= 27 && days <= 32) return 'month'
  return 'custom'
}

export function formatPeriodKind(kind: 'week' | 'month' | 'custom' | null): string {
  if (kind === 'week') return 'Weekly period'
  if (kind === 'month') return 'Monthly period'
  return 'Billing period'
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed)
}

export function formatDaysLeft(endIso: string | null, now = Date.now()): string {
  if (!endIso) return '—'
  const end = new Date(endIso).getTime()
  if (Number.isNaN(end)) return '—'
  const remaining = end - now
  if (remaining <= 0) return 'Ended'
  const days = Math.ceil(remaining / 86_400_000)
  if (days === 1) return '1 day left'
  return `${days} days left`
}

/** How full a bar should be when this amount is compared with the largest one. */
export function shareOfPeak(amount: number | null, peak: number | null): number {
  if (amount == null || peak == null || !Number.isFinite(amount) || !Number.isFinite(peak) || amount <= 0 || peak <= 0) return 0
  return Math.max(4, Math.min(100, Math.round((amount / peak) * 100)))
}

export function percentFilled(used: number | null, limit: number | null, fallback: number | null): number | null {
  if (used != null && limit != null && limit > 0) return Math.min(100, Math.max(0, (used / limit) * 100))
  return fallback
}

export interface AllowanceBar {
  plan: number | null
  bonus: number | null
  total: number | null
  planFill: number | null
}

/** Widths of the plan segment and the bonus-credit segment on one bar. */
export function allowanceBar(
  includedCents: number | null,
  limitCents: number | null,
  bonusCents: number | null,
  fallbackPercent: number | null,
): AllowanceBar {
  const bonus = bonusCents != null && bonusCents > 0 ? bonusCents : 0
  const included = includedCents != null && includedCents > 0 ? includedCents : 0
  const limit = limitCents != null && limitCents > 0 ? limitCents : null
  if (limit == null && included === 0 && bonus === 0) {
    if (fallbackPercent == null || !Number.isFinite(fallbackPercent)) return { plan: null, bonus: null, total: null, planFill: null }
    const total = Math.min(100, Math.max(0, fallbackPercent))
    return { plan: total, bonus: 0, total, planFill: total }
  }
  const poolLimit = limit ?? included
  const pool = poolLimit + bonus
  const planFill = limit != null ? Math.min(100, (Math.min(included, limit) / limit) * 100) : 100
  const plan = (Math.min(included, poolLimit) / pool) * 100
  const bonusShare = (bonus / pool) * 100
  return { plan, bonus: bonusShare, total: plan + bonusShare, planFill }
}

export function chatBlock(input: {
  percentUsed: number | null
  onDemandLimitCents: number | null
  resets: string | null
}): { title: string; detail: string } {
  const resets = input.resets && input.resets !== '—' ? input.resets : null
  const reset = resets ? ` Resets ${resets}.` : ''
  const onDemandOn = input.onDemandLimitCents != null && input.onDemandLimitCents > 0
  const percent = input.percentUsed
  if (percent == null || !Number.isFinite(percent)) {
    return { title: 'At 100%', detail: `You can keep chatting until this reaches 100%.${reset}` }
  }
  if (percent >= 100) {
    if (onDemandOn) {
      return { title: 'Pay as you go', detail: `This reached 100%. Pay-as-you-go is on, so chat can continue.${reset}` }
    }
    return { title: 'Chat stopped', detail: `This reached 100%, so chat waits until the reset.${reset}` }
  }
  return { title: 'You can chat', detail: `You can keep chatting until this reaches 100%.${reset}` }
}

const MODEL_JOB_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Design', pattern: /design|ui\b|ux\b|css|layout|frontend|visual/ },
  { label: 'Code', pattern: /code|coding|program|implement|composer|\bagent\b|daily use|\bfast\b/ },
  { label: 'Test', pattern: /\btests?\b|qa\b|\bspec\b/ },
  { label: 'Review', pattern: /review|audit|\bdiff\b|opus|difficult|high effort|xhigh|max mode/ },
  { label: 'Debug', pattern: /debug|\bbug\b|traceback/ },
  { label: 'Plan', pattern: /\bplan\b|architect/ },
  { label: 'Refactor', pattern: /refactor|rewrite|cleanup/ },
  { label: 'Docs', pattern: /\bdocs?\b|readme|explain|comment/ },
  { label: 'Thinking', pattern: /think|reason|effort/ },
  { label: 'Images', pattern: /image|vision|screenshot/ },
  { label: 'Chat', pattern: /\bchat\b/ },
]

const AUTO_MODEL_NAMES = /^(auto|default|cursor-auto|agent-auto)$/i

export type ModelChoice = 'auto' | 'user'

export function isAutoModelName(name: string, bucket: string[] = []): boolean {
  const key = name.trim().toLowerCase()
  if (!key) return false
  if (AUTO_MODEL_NAMES.test(key)) return true
  return bucket.some((item) => item.trim().toLowerCase() === key)
}

/** Who picked this model: Cursor's Auto, or the user. One card is never both. */
export function modelChoice(input: {
  model: string
  autoBucket?: string[]
  autoCents?: number | null
  apiCents?: number | null
  counts?: { auto: number; user: number } | null
}): ModelChoice | null {
  const counts = input.counts
  if (counts && (counts.auto > 0 || counts.user > 0)) {
    return counts.user > counts.auto ? 'user' : 'auto'
  }
  if (isAutoModelName(input.model, input.autoBucket ?? [])) return 'auto'
  const auto = input.autoCents ?? 0
  const api = input.apiCents ?? 0
  if (auto > 0 && api <= 0) return 'auto'
  if (api > 0 && auto <= 0) return 'user'
  return null
}

/** Programming jobs a model is useful for, read from its name and description. */
export function modelJobs(name: string, purpose: string): string[] {
  const text = `${name} ${purpose}`.toLowerCase()
  const jobs = MODEL_JOB_RULES.filter((job) => job.pattern.test(text)).map((job) => job.label)
  return jobs.length ? jobs : ['Code']
}

function uniqueNames(values: string[]): string[] {
  const names: string[] = []
  for (const value of values) {
    const key = value.trim()
    if (key && !names.includes(key)) names.push(key)
  }
  return names
}

/** Overall stars when no task is checked, otherwise stars for the checked tasks. */
export function modelRating(jobs: string[], selected: string[]): { score: number; label: string } {
  const unique = uniqueNames(jobs)
  const wanted = uniqueNames(selected)
  if (!wanted.length) {
    const breadth = unique.length
    const score = breadth >= 3 ? 5 : breadth === 2 ? 4 : breadth === 1 ? 3 : 1
    return { score, label: 'Overall' }
  }
  const hits = wanted.filter((job) => unique.includes(job)).length
  let score = 1
  if (hits > 0) {
    const ratio = hits / wanted.length
    score = ratio >= 1 ? 5 : ratio >= 0.75 ? 4 : ratio >= 0.5 ? 3 : 2
  }
  const label = wanted.length <= 2 ? wanted.join(' · ') : `${hits} of ${wanted.length} tasks`
  return { score, label }
}

export function togglePick(picks: string[], name: string): string[] {
  const key = name.trim()
  if (!key) return picks
  return picks.includes(key) ? picks.filter((item) => item !== key) : [...picks, key]
}

export type SmartModel = { model: string; jobs: string[]; used?: boolean }

export type WorkAnswers = {
  project?: string | string[]
  work?: string[]
  depth?: string
}

const PROJECT_WORK: Record<string, { label: string; jobs: string[] }> = {
  app: { label: 'an app', jobs: ['Code', 'Design', 'Test'] },
  library: { label: 'a library', jobs: ['Code', 'Review', 'Test', 'Docs'] },
  data: { label: 'data work', jobs: ['Code', 'Debug', 'Plan'] },
  docs: { label: 'writing', jobs: ['Docs', 'Chat', 'Plan'] },
  design: { label: 'design', jobs: ['Design', 'Images', 'Code'] },
}

const USER_WORK: Record<string, { label: string; jobs: string[] }> = {
  code: { label: 'writing code', jobs: ['Code'] },
  plan: { label: 'planning', jobs: ['Plan'] },
  debug: { label: 'fixing bugs', jobs: ['Debug'] },
  review: { label: 'reviewing changes', jobs: ['Review'] },
  test: { label: 'writing tests', jobs: ['Test'] },
  docs: { label: 'writing docs', jobs: ['Docs'] },
  design: { label: 'designing the interface', jobs: ['Design', 'Images'] },
  refactor: { label: 'refactoring', jobs: ['Refactor', 'Code'] },
}

function joinWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

function chosenKeys(value: string | string[] | undefined): string[] {
  const list = Array.isArray(value) ? value : value ? [value] : []
  return [...new Set(list.filter((key) => key.trim()))]
}

/** A short model list for the project types and the work the user is doing. */
export function smartPick(models: SmartModel[], answers: WorkAnswers): { ids: string[]; note: string } {
  const projects = chosenKeys(answers.project).flatMap((key) => {
    const item = PROJECT_WORK[key]
    return item ? [item] : []
  })
  if (!projects.length) return { ids: [], note: 'Choose at least one kind of project.' }
  const work = chosenKeys(answers.work).flatMap((key) => {
    const item = USER_WORK[key]
    return item ? [item] : []
  })
  const wanted: string[] = []
  const add = (job: string): void => {
    if (!wanted.includes(job)) wanted.push(job)
  }
  for (const project of projects) for (const job of project.jobs) add(job)
  for (const item of work) for (const job of item.jobs) add(job)
  if (answers.depth === 'hard') add('Thinking')

  const pool = models.filter((model) => model.model.trim())
  const projectLabel = joinWords(projects.map((project) => project.label))
  const workText = work.length ? ` You are ${joinWords(work.map((item) => item.label))}.` : ''
  if (!pool.length) return { ids: [], note: 'Sign in to see this account’s models.' }

  const covered = new Set<string>()
  const chosen: SmartModel[] = []
  const limit = Math.min(wanted.length, 6)
  while (covered.size < wanted.length && chosen.length < limit) {
    let best: SmartModel | null = null
    let bestCount = 0
    for (const model of pool) {
      if (chosen.includes(model)) continue
      const count = wanted.filter((job) => !covered.has(job) && model.jobs.includes(job)).length
      if (!count) continue
      const better = !best || count > bestCount || (count === bestCount && Boolean(model.used) && !best.used)
      if (better) {
        best = model
        bestCount = count
      }
    }
    if (!best) break
    chosen.push(best)
    for (const job of wanted) if (best.jobs.includes(job)) covered.add(job)
  }

  if (!chosen.length) {
    return { ids: [], note: `No model in this list matches ${projectLabel}.${workText} Choose the cards yourself.` }
  }
  const coveredWords = wanted.filter((job) => covered.has(job)).map((job) => job.toLowerCase())
  const missing = wanted.filter((job) => !covered.has(job)).map((job) => job.toLowerCase())
  const missingSentence = missing.length ? ` Nothing here is marked for ${joinWords(missing)}.` : ''
  return {
    ids: chosen.map((model) => model.model),
    note: `Picked ${chosen.length} for ${projectLabel}.${workText} This covers ${joinWords(coveredWords)}.${missingSentence} Change any card, then save.`,
  }
}

export function formatPercent(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

export function plainText(value: string | null | undefined): string {
  if (!value?.trim()) return ''
  let text = value
  for (let pass = 0; pass < 2; pass += 1) text = decodeEntities(text)
  text = text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|td)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(text).replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim()
}

export interface TextPart {
  kind: 'text' | 'strong' | 'em'
  text: string
}

export function descriptionParts(value: string | null | undefined): TextPart[] {
  const source = plainText(value).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
  if (!source) return []
  const parts: TextPart[] = []
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*/g
  let last = 0
  for (let match = pattern.exec(source); match; match = pattern.exec(source)) {
    if (match.index > last) parts.push({ kind: 'text', text: source.slice(last, match.index) })
    const text = (match[1] ?? match[2] ?? '').trim()
    if (text) parts.push({ kind: match[1] != null ? 'strong' : 'em', text })
    last = match.index + match[0].length
  }
  const rest = source
    .slice(last)
    .replace(/\s+\*{1,2}[^*]*$/, '')
    .replace(/\s+\[[^\]]*$/, '')
  if (rest) parts.push({ kind: 'text', text: rest })
  return parts.filter((part) => part.text)
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) => fromCode(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_match, code: string) => fromCode(Number(code)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
}

function fromCode(code: number): string {
  if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return ''
  return String.fromCodePoint(code)
}

export function formatTokens(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const scaled: [number, string] | null =
    abs >= 1_000_000_000
      ? [value / 1_000_000_000, 'B']
      : abs >= 1_000_000
        ? [value / 1_000_000, 'M']
        : abs >= 1_000
          ? [value / 1_000, 'k']
          : null
  if (!scaled) return String(Math.round(value))
  const rounded = Math.round(scaled[0] * 10) / 10
  const digits = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
  return `${digits}${scaled[1]}`
}

export function formatUsdFromCents(cents: number | null): string {
  if (cents == null || !Number.isFinite(cents)) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100)
}

export function formatSpend(used: number | null, limit: number | null): string {
  if (used == null && limit == null) return 'Included usage not reported'
  if (used != null && limit != null) {
    return `${formatUsdFromCents(used)} of ${formatUsdFromCents(limit)} included`
  }
  if (used != null) return `${formatUsdFromCents(used)} included`
  return `${formatUsdFromCents(limit)} included limit`
}

export function formatDay(day: string): string {
  const parsed = new Date(`${day}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return day
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(parsed)
}

export function formatMonth(month: string): string {
  const parsed = new Date(`${month}-01T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return month
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(parsed)
}

export function formatFetched(iso: string | null): string {
  if (!iso) return 'Not loaded'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return 'Not loaded'
  return `Updated ${new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed)}`
}
