import { Heart, QrCode, Radar, RefreshCw, Search, X } from 'lucide-react'
import { formatUpdatedLabel } from '../utils/format'

interface HeaderBarProps {
  query: string
  onQueryChange: (val: string) => void
  totalCount: number
  updatedAt?: string
  bookmarkCount: number
  bookmarksOnly: boolean
  onToggleBookmarksOnly: () => void
  onOpenShare: () => void
  onRefresh: () => void
  loading: boolean
}

export function HeaderBar({
  query,
  onQueryChange,
  totalCount,
  updatedAt,
  bookmarkCount,
  bookmarksOnly,
  onToggleBookmarksOnly,
  onOpenShare,
  onRefresh,
  loading,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E3E5E7] shadow-[0_1px_4px_rgba(0,0,0,0.03)] toy-header-safe">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
        {/* Left: Voxel Grass Block + Radar Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-200/90 flex items-center justify-center shadow-xs">
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-[5px] overflow-hidden flex flex-col shadow-inner ring-1 ring-black/5">
              <div className="h-2 sm:h-2.5 bg-[#3DA35D] w-full" />
              <div className="flex-1 bg-[#8B5A2B] w-full" />
            </div>
            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#FB7299] text-white flex items-center justify-center ring-2 ring-white">
              <Radar className="w-2.5 h-2.5" />
            </span>
          </div>
          <div className="flex flex-col">
            <h1 className="text-[15px] sm:text-lg font-extrabold tracking-tight text-[#18191C] leading-tight">
              MC整合包发布雷达
            </h1>
            <span className="text-[11px] text-slate-500 hidden sm:inline-block">
              仅收录B站《我的世界》整合包发布视频
            </span>
          </div>
        </div>

        {/* Center: Desktop Pill Search */}
        <div className="flex-1 max-w-xl hidden md:block">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="搜索整合包名、MC版本、加载器、UP主或 BV 号..."
              className="w-full pl-10 pr-9 py-2 bg-[#F1F2F3] hover:bg-slate-200/70 focus:bg-white border border-transparent focus:border-[#FB7299]/50 focus:ring-4 focus:ring-[#FB7299]/10 rounded-full text-sm text-[#18191C] placeholder-slate-400 transition-all outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="清空搜索"
                className="absolute right-3 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Status Pill + Bookmarks + Share */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            title="刷新数据"
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 text-xs font-medium border border-emerald-200/80 transition-colors cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {formatUpdatedLabel(updatedAt)} · {totalCount}个发布
            </span>
            <RefreshCw className={`w-3 h-3 ml-0.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleBookmarksOnly}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all active:scale-95 cursor-pointer ${
              bookmarksOnly
                ? 'bg-[#FB7299] text-white shadow-sm'
                : 'bg-[#FB7299]/10 hover:bg-[#FB7299]/15 text-[#FB7299]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${bookmarksOnly ? 'fill-white' : 'fill-[#FB7299]'}`} />
            <span className="hidden sm:inline">我的想玩</span>
            <span className="sm:hidden">想玩</span>
            <span
              className={`px-1.5 py-0.5 text-[11px] font-bold rounded-full leading-none ${
                bookmarksOnly ? 'bg-white/25 text-white' : 'bg-[#FB7299] text-white'
              }`}
            >
              {bookmarkCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            title="分享与二维码"
            aria-label="分享与二维码"
            className="inline-flex items-center justify-center gap-1 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full bg-[#F1F2F3] hover:bg-slate-200/80 text-slate-700 text-sm font-medium transition-colors active:scale-95 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-semibold">分享</span>
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="px-3.5 pb-2.5 md:hidden">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="搜整合包名 / 版本 / UP主 / BV号"
            className="w-full h-9 pl-9 pr-8 bg-[#F1F2F3] focus:bg-white border border-transparent focus:border-[#FB7299]/50 rounded-full text-xs text-[#18191C] placeholder-slate-400 outline-none transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="清空搜索"
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
