import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { changelogLine, highestReleaseLevel, nextVersion, pushedCommitRange } from '../src/version-bump.ts'

const extensionId = process.env.EXTENSION_ID
if (!extensionId) throw new Error('EXTENSION_ID is required.')

const response = execFileSync(
  'curl',
  [
    '-fsS',
    'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery?api-version=3.0-preview.1',
    '-H',
    'Content-Type: application/json',
    '-H',
    'Accept: application/json;api-version=3.0-preview.1',
    '-d',
    JSON.stringify({
      filters: [{ criteria: [{ filterType: 7, value: extensionId }], pageNumber: 1, pageSize: 1 }],
      flags: 914,
    }),
  ],
  { encoding: 'utf8' },
)
const published =
  JSON.parse(response).results?.[0]?.extensions?.[0]?.versions?.map((item) => item.version) ?? []
const current = JSON.parse(fs.readFileSync('package.json', 'utf8')).version

if (!published.includes(current)) {
  console.log(`Version ${current} is not on the Marketplace yet.`)
  process.exit(0)
}

const rank = (version) => version.split('.').map((part) => Number(part) || 0)
const compare = (left, right) => {
  const a = rank(left)
  const b = rank(right)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0)
    if (diff !== 0) return diff
  }
  return 0
}
const latest = published.reduce((best, version) => (compare(version, best) > 0 ? version : best), current)
const before = process.env.BEFORE_SHA || ''
const range = pushedCommitRange(before, (sha) => {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', `${sha}^{commit}`], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})
if (range[0] === '-1' && before.trim() && !/^0+$/.test(before.trim())) {
  console.log(`Previous commit ${before} is not in this checkout. The latest commit message decides the release level.`)
}
const log = execFileSync('git', ['log', ...range, '--format=%B%x1e'], { encoding: 'utf8' })
const messages = log
  .split('\x1e')
  .map((message) => message.trim())
  .filter((message) => message.length > 0 && !message.includes('[skip ci]'))
const level = highestReleaseLevel(messages)
const bumped = nextVersion(latest, level)

execFileSync('npm', ['version', bumped, '--no-git-tag-version'], { stdio: 'inherit' })
const changelog = fs.readFileSync('CHANGELOG.md', 'utf8')
const entry = `## ${bumped}\n\n- ${changelogLine(level)}\n\n`
if (!changelog.includes(`## ${bumped}\n`)) {
  fs.writeFileSync('CHANGELOG.md', changelog.replace('# Changelog\n\n', `# Changelog\n\n${entry}`))
}
console.log(`Raised ${current} to ${bumped} as a ${level} release.`)
