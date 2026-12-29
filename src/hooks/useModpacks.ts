import { useCallback, useEffect, useMemo, useState } from 'react'
import { getDataSourceUrls } from '../config/dataSource'
import { loadBookmarks, saveBookmarks } from '../services/toyBridge'
import type { ModpackDataset, ModpackVideo, SortKey } from '../types/modpack'

export const VERSION_OPTIONS = ['全部版本', '1.21', '1.20.1', '1.19.2', '1.18.2', '1.16.5', '1.12.2']
export const LOADER_OPTIONS = ['全部', 'Forge', 'Fabric', 'NeoForge', 'Quilt']
export const GAMEPLAY_OPTIONS = [
  '科技工业',
  '魔法奇幻',
  'RPG冒险',
  '空岛生存',
  '养老种田',
  '恐怖求生',
  '魔改专家',
  '原版增强',
  '轻量优化',
  '枪械现代',
  '剧情任务',
]

export function useModpacks() {
  const [dataset, setDataset] = useState<ModpackDataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sourceLabel, setSourceLabel] = useState<'cdn' | 'snapshot'>('snapshot')

  const [query, setQuery] = useState('')
  const [selectedVersion, setSelectedVersion] = useState('全部版本')
  const [selectedLoader, setSelectedLoader] = useState('全部')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [originalOnly, setOriginalOnly] = useState(false)
  const [bookmarksOnly, setBookmarksOnly] = useState(false)
  const [sortBy, setSortBy] = useState<SortKey>('latest')

  const [bookmarks, setBookmarks] = useState<string[]>([])

  const fetchDataset = useCallback(async (bustCache = false) => {
    setLoading(true)
    setError(null)
    const urls = getDataSourceUrls(bustCache)

    for (const url of urls) {
      try {
        const controller = new AbortController()
        const timer = window.setTimeout(() => controller.abort(), 5000)
        const resp = await fetch(url, { signal: controller.signal, cache: 'no-store' })
        window.clearTimeout(timer)
        if (!resp.ok) continue
        const json = (await resp.json()) as ModpackDataset
        if (json && Array.isArray(json.items)) {
          setDataset(json)
          setSourceLabel(url.startsWith('http') ? 'cdn' : 'snapshot')
          setLoading(false)
          return
        }
      } catch {
        // Try next fallback URL
      }
    }

    setError('加载整合包数据失败，请稍后重试')
    setLoading(false)
  }, [])

  useEffect(() => {
    void fetchDataset(false)
    void loadBookmarks().then(setBookmarks)
  }, [fetchDataset])

  const toggleBookmark = useCallback(
    async (bvid: string): Promise<{ added: boolean; rateLimited?: boolean }> => {
      let added = false
      let nextList: string[] = []
      setBookmarks((prev) => {
        if (prev.includes(bvid)) {
          added = false
          nextList = prev.filter((id) => id !== bvid)
        } else {
          added = true
          nextList = [bvid, ...prev]
        }
        return nextList
      })
      const res = await saveBookmarks(nextList)
      return { added, rateLimited: res.rateLimited }
    },
    [],
  )

  const resetFilters = useCallback(() => {
    setQuery('')
    setSelectedVersion('全部版本')
    setSelectedLoader('全部')
    setSelectedTag(null)
    setOriginalOnly(false)
    setBookmarksOnly(false)
  }, [])

  const filteredItems = useMemo<ModpackVideo[]>(() => {
    const items = dataset?.items ?? []
    const q = query.trim().toLowerCase()

    const list = items.filter((item) => {
      if (bookmarksOnly && !bookmarks.includes(item.bvid)) return false
      if (originalOnly && !item.isOriginal) return false

      if (selectedVersion !== '全部版本') {
        const hit = item.mcVersions.some((v) =>
          selectedVersion === '1.21' ? v.startsWith('1.21') : v === selectedVersion,
        )
        if (!hit) return false
      }

      if (selectedLoader !== '全部') {
        if (!item.loaders.includes(selectedLoader)) return false
      }

      if (selectedTag) {
        if (!item.gameplayTags.includes(selectedTag)) return false
      }

      if (q) {
        const haystack = [
          item.title,
          item.packName,
          item.bvid,
          item.author.name,
          item.description,
          ...item.mcVersions,
          ...item.loaders,
          ...item.gameplayTags,
          ...item.biliTags,
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }

      return true
    })

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'plays':
          return b.stats.view - a.stats.view
        case 'favs':
          return b.stats.favorite - a.stats.favorite
        case 'score':
          return b.releaseScore - a.releaseScore || b.pubdate - a.pubdate
        case 'latest':
        default:
          return b.pubdate - a.pubdate
      }
    })
  }, [dataset, query, selectedVersion, selectedLoader, selectedTag, originalOnly, bookmarksOnly, bookmarks, sortBy])

  return {
    dataset,
    items: filteredItems,
    totalCount: dataset?.total ?? 0,
    loading,
    error,
    sourceLabel,
    query,
    setQuery,
    selectedVersion,
    setSelectedVersion,
    selectedLoader,
    setSelectedLoader,
    selectedTag,
    setSelectedTag,
    originalOnly,
    setOriginalOnly,
    bookmarksOnly,
    setBookmarksOnly,
    sortBy,
    setSortBy,
    bookmarks,
    toggleBookmark,
    resetFilters,
    refresh: () => fetchDataset(true),
  }
}
