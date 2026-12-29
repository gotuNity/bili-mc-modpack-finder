/**
 * Safe wrapper around Bilibili Toy JS SDK (window.toy).
 *
 * Follows all bilibilitoy rules:
 * - Never uses window.open or external links; all navigation uses toy.navigate inside click handlers.
 * - Uses single-key batched JSON in toy.setCloudStorage (<= 1024 bytes) with localStorage fallback.
 * - Subscribes to toy.onContainerChange for CSS px safeArea insets on Bilibili App.
 * - Checks toy.isSupport(...) before calling App-only or optional APIs.
 */

export interface ToySafeArea {
  top: number
  bottom: number
  left: number
  right: number
}

interface ToyContainerState {
  deviceType?: string
  safeArea?: ToySafeArea
  orientation?: string
  immersive?: boolean
}

interface ToySDK {
  isSupport: (ability: string) => Promise<boolean>
  navigate: (req: { type: string; id: string; extra?: Record<string, string> }) => Promise<void>
  getCloudStorage: (keys: string[]) => Promise<Record<string, string | undefined>>
  setCloudStorage: (data: Record<string, string>) => Promise<void>
  share: (req: { title?: string; desc?: string; path?: string; imageUrl?: string }) => Promise<void>
  getQrCode: (req?: { path?: string; size?: number }) => Promise<string | { dataUrl?: string; url?: string }>
  onContainerChange: (cb: (state: ToyContainerState) => void) => () => void
  getContainerState?: () => Promise<ToyContainerState>
}

declare global {
  interface Window {
    toy?: ToySDK
  }
}

const BOOKMARK_STORAGE_KEY = 'mc_bookmarks_v1'
const LOCAL_STORAGE_KEY = 'bili_mc_modpack_bookmarks_v1'
const MAX_BOOKMARKS = 50 // 50 BV IDs JSON ~= 750 bytes, safely under Toy CloudStorage 1024B limit

function getSdk(): ToySDK | undefined {
  return typeof window !== 'undefined' ? window.toy : undefined
}

export async function isToyRuntime(): Promise<boolean> {
  const sdk = getSdk()
  if (!sdk || typeof sdk.isSupport !== 'function') return false
  try {
    return await sdk.isSupport('navigate')
  } catch {
    return false
  }
}

export async function navigateToVideo(bvid: string): Promise<{ ok: boolean; fallbackCopied?: boolean; message: string }> {
  const sdk = getSdk()
  if (sdk) {
    try {
      const supported = await sdk.isSupport('navigate')
      if (supported) {
        await sdk.navigate({ type: 'video', id: bvid, extra: { from: 'mc_modpack_toy' } })
        return { ok: true, message: '正在打开 B站视频...' }
      }
    } catch {
      // Fall through to preview-mode copy hint
    }
  }
  const copied = await copyText(bvid)
  return {
    ok: false,
    fallbackCopied: copied,
    message: copied
      ? `当前为本地预览环境，已复制视频号 ${bvid}（在 B站 Toy 内点击将直达视频页）`
      : `当前为本地预览环境，视频号：${bvid}（在 B站 Toy 内点击将直达视频页）`,
  }
}

export async function navigateToSpace(mid: number, name: string): Promise<{ ok: boolean; message: string }> {
  const sdk = getSdk()
  if (sdk && mid > 0) {
    try {
      const supported = await sdk.isSupport('navigate')
      if (supported) {
        await sdk.navigate({ type: 'space', id: String(mid), extra: { from: 'mc_modpack_toy' } })
        return { ok: true, message: `正在打开 ${name} 的 B站空间...` }
      }
    } catch {
      // Fall through
    }
  }
  return {
    ok: false,
    message: `UP主：${name}（在 B站 Toy 内点击将直达 UP主空间）`,
  }
}

export async function loadBookmarks(): Promise<string[]> {
  const local = readLocalBookmarks()
  const sdk = getSdk()
  if (!sdk) return local

  try {
    const supported = await sdk.isSupport('getCloudStorage')
    if (!supported) return local
    const result = await sdk.getCloudStorage([BOOKMARK_STORAGE_KEY])
    const raw = result?.[BOOKMARK_STORAGE_KEY]
    if (!raw) return local
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      const merged = Array.from(new Set([...parsed.map(String), ...local])).slice(0, MAX_BOOKMARKS)
      writeLocalBookmarks(merged)
      return merged
    }
  } catch {
    // Graceful fallback when not logged in or rate limited
  }
  return local
}

export async function saveBookmarks(bvids: string[]): Promise<{ syncedCloud: boolean; rateLimited?: boolean }> {
  const trimmed = Array.from(new Set(bvids)).slice(0, MAX_BOOKMARKS)
  writeLocalBookmarks(trimmed)

  const sdk = getSdk()
  if (!sdk) return { syncedCloud: false }

  try {
    const supported = await sdk.isSupport('setCloudStorage')
    if (!supported) return { syncedCloud: false }
    await sdk.setCloudStorage({ [BOOKMARK_STORAGE_KEY]: JSON.stringify(trimmed) })
    return { syncedCloud: true }
  } catch (err: unknown) {
    const e = err as { type?: string; code?: number } | null
    if (e?.type === 'http_error' && e?.code === 307044) {
      return { syncedCloud: false, rateLimited: true }
    }
    return { syncedCloud: false }
  }
}

export async function shareToyPage(params: {
  title: string
  desc: string
  path?: string
}): Promise<{ ok: boolean; message: string }> {
  const sdk = getSdk()
  if (sdk) {
    try {
      const canShare = await sdk.isSupport('share')
      if (canShare) {
        await sdk.share({
          title: params.title,
          desc: params.desc,
          path: params.path || '',
        })
        return { ok: true, message: '已拉起 B站分享面板' }
      }
    } catch {
      // Fall through to QR modal
    }
  }
  return { ok: false, message: '当前环境不支持直接拉起 App 分享，请使用二维码分享' }
}

export async function fetchToyQrCode(path = ''): Promise<string | null> {
  const sdk = getSdk()
  if (!sdk) return null
  try {
    const supported = await sdk.isSupport('getQrCode')
    if (!supported) return null
    const res = await sdk.getQrCode(path ? { path, size: 320 } : { size: 320 })
    if (typeof res === 'string') return res
    return res?.dataUrl || res?.url || null
  } catch {
    return null
  }
}

export async function subscribeSafeArea(onUpdate: (area: ToySafeArea) => void): Promise<() => void> {
  const sdk = getSdk()
  if (!sdk) return () => {}
  try {
    const supported = await sdk.isSupport('onContainerChange')
    if (!supported) return () => {}
    const unsub = sdk.onContainerChange((state) => {
      if (state?.safeArea) {
        onUpdate(state.safeArea)
      }
    })
    return typeof unsub === 'function' ? unsub : () => {}
  } catch {
    return () => {}
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

function readLocalBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function writeLocalBookmarks(bvids: string[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(bvids))
  } catch {
    // Ignore storage quota errors
  }
}
