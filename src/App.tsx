import { Inbox, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FilterPanel } from './components/FilterPanel'
import { HeaderBar } from './components/HeaderBar'
import { ModpackCard } from './components/ModpackCard'
import { ModpackDetailModal } from './components/ModpackDetailModal'
import { ShareQrModal } from './components/ShareQrModal'
import { useModpacks } from './hooks/useModpacks'
import {
  copyText,
  navigateToSpace,
  navigateToVideo,
  subscribeSafeArea,
} from './services/toyBridge'
import type { ModpackVideo } from './types/modpack'
import { formatUpdatedLabel } from './utils/format'

export default function App() {
  const {
    dataset,
    items,
    totalCount,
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
    refresh,
  } = useModpacks()

  const [activeVideo, setActiveVideo] = useState<ModpackVideo | null>(null)
  const [shareState, setShareState] = useState<{
    open: boolean
    title: string
    desc: string
    path: string
  }>({
    open: false,
    title: 'MC整合包发布雷达 · B站整合包首发索引',
    desc: '精准过滤实况与盘点，只看 B站《我的世界》整合包发布视频！',
    path: '',
  })
  const [toast, setToast] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Subscribe to Bilibili App container safeArea insets (CSS px)
  useEffect(() => {
    let cleanup: () => void = () => {}
    void subscribeSafeArea((area) => {
      const root = document.documentElement.style
      root.setProperty('--toy-safe-top', `${area.top || 0}px`)
      root.setProperty('--toy-safe-bottom', `${area.bottom || 0}px`)
      root.setProperty('--toy-safe-left', `${area.left || 0}px`)
      root.setProperty('--toy-safe-right', `${area.right || 0}px`)
    }).then((unsub) => {
      cleanup = unsub
    })
    return () => cleanup()
  }, [])

  // Sync hash route #/detail/<bvid> so shared QR / Toy links open the exact modpack
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash
      const match = hash.match(/^#\/detail\/(BV[0-9A-Za-z]+)/)
      if (match && dataset?.items) {
        const found = dataset.items.find((v) => v.bvid === match[1])
        if (found) setActiveVideo(found)
      }
    }
    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [dataset])

  const openDetail = useCallback((item: ModpackVideo) => {
    setActiveVideo(item)
    window.history.replaceState(null, '', `#/detail/${item.bvid}`)
  }, [])

  const closeDetail = useCallback(() => {
    setActiveVideo(null)
    if (window.location.hash.startsWith('#/detail/')) {
      window.history.replaceState(null, '', '#/')
    }
  }, [])

  const handleToggleBookmark = useCallback(
    async (bvid: string) => {
      const res = await toggleBookmark(bvid)
      if (res.rateLimited) {
        showToast('已暂存本地（云端同步触发限流，稍后自动同步）')
      } else {
        showToast(res.added ? '已加入「我的想玩」' : '已从「我的想玩」移除')
      }
    },
    [toggleBookmark, showToast],
  )

  const handleJumpVideo = useCallback(
    async (bvid: string) => {
      const res = await navigateToVideo(bvid)
      showToast(res.message)
    },
    [showToast],
  )

  const handleJumpSpace = useCallback(
    async (mid: number, name: string) => {
      const res = await navigateToSpace(mid, name)
      showToast(res.message)
    },
    [showToast],
  )

  const handleCopyBvid = useCallback(
    async (bvid: string) => {
      const ok = await copyText(bvid)
      showToast(ok ? `已复制视频号 ${bvid}` : `视频号：${bvid}`)
    },
    [showToast],
  )

  const handleShareItem = useCallback((item: ModpackVideo) => {
    setShareState({
      open: true,
      title: `${item.packName || item.title} · MC整合包发布`,
      desc: `${item.mcVersions[0] ? `[${item.mcVersions[0]}] ` : ''}${item.loaders[0] ? `${item.loaders[0]} ` : ''}${item.title}`,
      path: `#/detail/${item.bvid}`,
    })
  }, [])

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        query.trim() ||
          selectedVersion !== '全部版本' ||
          selectedLoader !== '全部' ||
          selectedTag ||
          originalOnly ||
          bookmarksOnly,
      ),
    [query, selectedVersion, selectedLoader, selectedTag, originalOnly, bookmarksOnly],
  )

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F8]">
      <HeaderBar
        query={query}
        onQueryChange={setQuery}
        totalCount={totalCount}
        updatedAt={dataset?.updatedAt}
        bookmarkCount={bookmarks.length}
        bookmarksOnly={bookmarksOnly}
        onToggleBookmarksOnly={() => setBookmarksOnly((v) => !v)}
        onOpenShare={() =>
          setShareState({
            open: true,
            title: 'MC整合包发布雷达 · B站整合包首发索引',
            desc: `已精准收录 ${totalCount} 个 B站《我的世界》整合包发布视频，欢迎来逛！`,
            path: '',
          })
        }
        onRefresh={refresh}
        loading={loading}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 toy-bottom-safe">
        <FilterPanel
          selectedVersion={selectedVersion}
          onSelectVersion={setSelectedVersion}
          selectedLoader={selectedLoader}
          onSelectLoader={setSelectedLoader}
          selectedTag={selectedTag}
          onSelectTag={setSelectedTag}
          originalOnly={originalOnly}
          onToggleOriginalOnly={() => setOriginalOnly((v) => !v)}
          bookmarksOnly={bookmarksOnly}
          sortBy={sortBy}
          onSortChange={setSortBy}
          filteredCount={items.length}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
        />

        {/* Content Area */}
        {loading && !dataset ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-[#E3E5E7] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-slate-200/80" />
                <div className="p-3.5 space-y-2.5">
                  <div className="h-4 bg-slate-200 rounded w-11/12" />
                  <div className="h-4 bg-slate-200 rounded w-7/12" />
                  <div className="flex gap-1.5">
                    <div className="h-5 w-14 bg-slate-100 rounded-full" />
                    <div className="h-5 w-16 bg-slate-100 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-[#E3E5E7] p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">{error}</p>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FB7299] text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重新加载
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E3E5E7] p-12 text-center space-y-3">
            <Inbox className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-700">
              {bookmarksOnly ? '你的「想玩」清单还是空的' : '当前筛选条件下暂无整合包发布视频'}
            </div>
            <p className="text-xs text-slate-500">
              {bookmarksOnly
                ? '点击视频卡片右上角的心形按钮即可收藏心仪的整合包。'
                : '试试放宽 MC 版本、加载器或玩法标签筛选条件。'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-full bg-[#FB7299] hover:bg-[#e86289] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              查看全部发布视频
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
            {items.map((item) => (
              <ModpackCard
                key={item.bvid}
                item={item}
                bookmarked={bookmarks.includes(item.bvid)}
                onToggleBookmark={handleToggleBookmark}
                onOpenDetail={openDetail}
                onJumpVideo={handleJumpVideo}
              />
            ))}
          </div>
        )}
      </main>

      {/* Mobile Floating Summary Pill */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 lg:hidden pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E3E5E7] shadow-lg text-[11px] text-slate-600 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>
            已收录 {totalCount} 个发布视频 · {formatUpdatedLabel(dataset?.updatedAt)}
          </span>
        </div>
      </div>

      {/* Footer */}
      <footer className="hidden sm:block border-t border-[#E3E5E7] bg-white/70 py-4 px-6 text-center text-xs text-slate-400">
        数据定时抓取自 B站公开视频并经双层发布引擎过滤（仅收录整合包发布视频）· 站内视频跳转由 Bilibili Toy SDK 驱动 ·
        数据源：{sourceLabel === 'cdn' ? 'jsDelivr 云端实时同步' : '内置最新快照'}
      </footer>

      {/* Detail Modal */}
      <ModpackDetailModal
        item={activeVideo}
        bookmarked={activeVideo ? bookmarks.includes(activeVideo.bvid) : false}
        onClose={closeDetail}
        onToggleBookmark={handleToggleBookmark}
        onJumpVideo={handleJumpVideo}
        onJumpSpace={handleJumpSpace}
        onCopyBvid={handleCopyBvid}
        onShareItem={handleShareItem}
      />

      {/* Share & QR Modal */}
      <ShareQrModal
        open={shareState.open}
        title={shareState.title}
        desc={shareState.desc}
        path={shareState.path}
        onClose={() => setShareState((s) => ({ ...s, open: false }))}
        onToast={showToast}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#18191C]/90 text-white text-xs font-medium shadow-lg max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
  )
}
