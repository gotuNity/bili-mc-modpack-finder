/**
 * Bilibili Toy compliance auditor & standard .zip packager.
 *
 * Verifies dist/ against Bilibili Toy static bundle rules:
 * - index.html at root + includes toy-sdk.js
 * - Only whitelisted file extensions (no .map, .ts, .py, etc.)
 * - File count well below 2,000 (hard limit 10,000)
 * - No root-absolute /assets/ paths
 * - No forbidden external redirects (target="_blank", window.open)
 *
 * Produces release/mc-modpack-finder-toy.zip with POSIX forward-slash paths.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST_DIR = path.join(ROOT, 'dist')
const RELEASE_DIR = path.join(ROOT, 'release')
const OUT_ZIP = path.join(RELEASE_DIR, 'mc-modpack-finder-toy.zip')

// Official Bilibili Toy static asset whitelist (excluding .map intentionally)
const ALLOWED_EXTS = new Set([
  '.html', '.htm', '.css', '.js', '.json', '.wasm', '.webmanifest',
  '.txt', '.data', '.md', '.csv', '.tsv', '.xml', '.lrc', '.ini', '.pdf',
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.avif', '.ico',
  '.woff2', '.woff', '.ttf', '.eot', '.otf',
  '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm', '.mov',
])

function walkFiles(dir, base = dir) {
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, base))
    } else if (entry.isFile()) {
      const rel = path.relative(base, full).split(path.sep).join('/')
      results.push({ full, rel })
    }
  }
  return results
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error('[package:toy] dist/ not found. Run `npm run build` first.')
    process.exit(1)
  }

  const files = walkFiles(DIST_DIR)
  const errors = []

  if (!files.some((f) => f.rel === 'index.html')) {
    errors.push('Missing root index.html in dist/')
  }

  if (files.length > 2000) {
    errors.push(`Too many files in dist/ (${files.length} > 2000 recommended limit)`)
  }

  for (const f of files) {
    const ext = path.extname(f.rel).toLowerCase()
    if (!ALLOWED_EXTS.has(ext)) {
      errors.push(`Disallowed file extension in Toy bundle: ${f.rel}`)
    }
    if (f.rel === 'index.html') {
      const html = fs.readFileSync(f.full, 'utf8')
      if (!html.includes('toy-sdk.js')) {
        errors.push('index.html does not include toy-sdk.js')
      }
      if (/["']\/assets\//.test(html)) {
        errors.push('index.html contains root-absolute /assets/ path (must be relative ./)')
      }
    }
    if (ext === '.html' || ext === '.js') {
      const content = fs.readFileSync(f.full, 'utf8')
      if (/target\s*=\s*["']_blank["']/i.test(content)) {
        errors.push(`Forbidden target="_blank" external link found in ${f.rel}`)
      }
      if (/\bwindow\.open\s*\(/.test(content)) {
        errors.push(`Forbidden window.open(...) call found in ${f.rel}`)
      }
    }
  }

  if (errors.length > 0) {
    console.error('[package:toy] Compliance audit FAILED:')
    for (const err of errors) console.error(`  - ${err}`)
    process.exit(1)
  }

  const zip = new JSZip()
  for (const f of files) {
    zip.file(f.rel, fs.readFileSync(f.full))
  }

  fs.mkdirSync(RELEASE_DIR, { recursive: true })
  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  })
  fs.writeFileSync(OUT_ZIP, buffer)

  const kb = (buffer.length / 1024).toFixed(1)
  console.log('[package:toy] Bilibili Toy compliance audit PASSED!')
  console.log(`[package:toy] Files (${files.length}):`)
  for (const f of files) {
    console.log(`  - ${f.rel}`)
  }
  console.log(`[package:toy] Zip ready for upload: ${OUT_ZIP} (${kb} KB)`)
}

main().catch((err) => {
  console.error('[package:toy] Failed:', err)
  process.exit(1)
})
