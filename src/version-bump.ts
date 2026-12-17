export type ReleaseLevel = 'patch' | 'minor' | 'major'

const rank: Record<ReleaseLevel, number> = { patch: 1, minor: 2, major: 3 }

export function releaseLevel(message: string): ReleaseLevel {
  const text = String(message || '')
  const subject = text.split('\n')[0]?.trim() || ''
  const breaking =
    /^[a-zA-Z]+(?:\([^)]*\))?!:/.test(subject) ||
    /^breaking\b/i.test(subject) ||
    /^BREAKING CHANGE\b/m.test(text)
  if (breaking) return 'major'
  if (/^(feat|feature)(?:\([^)]*\))?:/.test(subject)) return 'minor'
  return 'patch'
}

export function highestReleaseLevel(messages: readonly string[]): ReleaseLevel {
  let best: ReleaseLevel = 'patch'
  for (const message of messages) {
    const level = releaseLevel(message)
    if (rank[level] > rank[best]) best = level
  }
  return best
}

export function nextVersion(version: string, level: ReleaseLevel): string {
  const parts = String(version)
    .split('.')
    .map((part) => Number(part) || 0)
  const major = parts[0] || 0
  const minor = parts[1] || 0
  const patch = parts[2] || 0
  if (level === 'major') return `${major + 1}.0.0`
  if (level === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

export function pushedCommitRange(before: string | null | undefined, known: (sha: string) => boolean): string[] {
  const sha = (before ?? '').trim()
  if (!sha || /^0+$/.test(sha) || !known(sha)) return ['-1']
  return [`${sha}..HEAD`]
}

export function changelogLine(level: ReleaseLevel): string {
  if (level === 'major') return 'Major release for a breaking change.'
  if (level === 'minor') return 'Minor release for a new feature.'
  return 'Patch release for a fix or other change.'
}
