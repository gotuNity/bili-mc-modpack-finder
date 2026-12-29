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
export const GITHUB_REPO = '' // e.g. 'yourname/bili-mc-modpack-finder'
export const GITHUB_BRANCH = 'main'
export const DATA_FILE_PATH = 'data/modpacks.json'

export function getDataSourceUrls(bustCache = false): string[] {
  const qs = bustCache ? `?t=${Date.now()}` : ''
  const urls: string[] = []

  if (GITHUB_REPO.trim()) {
    const repo = GITHUB_REPO.trim()
    const base = `${repo}@${GITHUB_BRANCH}/${DATA_FILE_PATH}`
    urls.push(
      `https://cdn.jsdelivr.net/gh/${base}${qs}`,
      `https://fastly.jsdelivr.net/gh/${base}${qs}`,
      `https://gcore.jsdelivr.net/gh/${base}${qs}`,
    )
  }

  // Always include bundled relative snapshot as zero-failure fallback
  urls.push(`./data/modpacks.json${qs}`)
  return urls
}
