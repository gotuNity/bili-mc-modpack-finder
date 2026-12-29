/**
 * Data source configuration for Bilibili Toy.
 *
 * Bilibili Toy's built-in CSP connect-src natively allows jsDelivr CDNs
 * (cdn.jsdelivr.net / fastly.jsdelivr.net / gcore.jsdelivr.net) without
 * requiring external domain whitelist approval.
 *
 * After pushing this repository to a PUBLIC GitHub repo, set GITHUB_REPO
 * to "<your-github-username>/<repo-name>" to enable automatic cloud updates
 * driven by GitHub Actions. When left empty, the Toy seamlessly loads the
 * bundled snapshot at "./data/modpacks.json".
 */
export const GITHUB_REPO = 'gotuNity/bili-mc-modpack-finder'
export const GITHUB_BRANCH = 'main'
export const DATA_FILE_PATH = 'data/modpacks.json'

function formatUtcHourBucket(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  const h = String(date.getUTCHours()).padStart(2, '0')
  return `${y}-${m}-${d}-${h}`
}

function getRecentHourBuckets(count = 4): string[] {
  const now = Date.now()
  const buckets: string[] = []
  for (let i = 0; i < count; i++) {
    buckets.push(formatUtcHourBucket(new Date(now - i * 3600 * 1000)))
  }
  return buckets
}

export function getDataSourceUrls(bustCache = false): string[] {
  const qs = bustCache ? `?t=${Date.now()}` : ''
  const urls: string[] = []

  if (GITHUB_REPO.trim()) {
    const repo = GITHUB_REPO.trim()
    // 1. Zero-cache UTC hourly buckets (new URL per hour => age=0 on jsDelivr)
    for (const bucket of getRecentHourBuckets(4)) {
      urls.push(`https://fastly.jsdelivr.net/gh/${repo}@${GITHUB_BRANCH}/data/hourly/${bucket}.json${qs}`)
    }
    // 2. Fallback to main branch canonical file across fastly / gcore / cdn mirrors
    const base = `${repo}@${GITHUB_BRANCH}/${DATA_FILE_PATH}`
    urls.push(
      `https://fastly.jsdelivr.net/gh/${base}${qs}`,
      `https://gcore.jsdelivr.net/gh/${base}${qs}`,
      `https://cdn.jsdelivr.net/gh/${base}${qs}`,
    )
  }

  // 3. Always include bundled relative snapshot as zero-failure offline fallback
  urls.push(`./data/modpacks.json${qs}`)
  return urls
}
