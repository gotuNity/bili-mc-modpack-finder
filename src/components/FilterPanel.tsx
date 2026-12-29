import { RotateCcw, Sparkles } from 'lucide-react'
import { GAMEPLAY_OPTIONS, LOADER_OPTIONS, VERSION_OPTIONS } from '../hooks/useModpacks'
import type { SortKey } from '../types/modpack'
import { getLoaderBadgeClass } from '../utils/format'

interface FilterPanelProps {
  selectedVersion: string
  onSelectVersion: (v: string) => void
  selectedLoader: string
  onSelectLoader: (l: string) => void
  selectedTag: string | null
  onSelectTag: (t: string | null) => void
  originalOnly: boolean
  onToggleOriginalOnly: () => void
  bookmarksOnly: boolean
  sortBy: SortKey
  onSortChange: (s: SortKey) => void
  filteredCount: number
  hasActiveFilters: boolean
  onResetFilters: () => void
}

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'latest', label: '最新发布' },
  { key: 'plays', label: '最多播放' },
  { key: 'favs', label: '最多收藏' },
  { key: 'score', label: '发布置信度' },
]

export function FilterPanel({
  selectedVersion,
  onSelectVersion,
  selectedLoader,
  onSelectLoader,
  selectedTag,
  onSelectTag,
  originalOnly,
  onToggleOriginalOnly,
  bookmarksOnly,
  sortBy,
  onSortChange,
  filteredCount,
  hasActiveFilters,
  onResetFilters,
}: FilterPanelProps) {
  return (
    <section className="bg-white rounded-xl border border-[#E3E5E7] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-3.5 sm:p-5 space-y-3 sm:space-y-3.5">
      {/* Row 1: MC Version + Mobile Loader inline */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <span className="text-xs font-bold text-slate-500 w-20 shrink-0 hidden sm:inline-block">
          MC 版本
        </span>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
          {VERSION_OPTIONS.map((ver) => {
            const active = selectedVersion === ver
            return (
              <button
                key={ver}
                type="button"
                onClick={() => onSelectVersion(ver)}
                className={`shrink-0 px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FB7299] text-white font-semibold shadow-xs'
                    : 'bg-[#F1F2F3] text-slate-600 font-medium hover:bg-slate-200/80'
                }`}
              >
                {ver === '1.21' ? '1.21.x' : ver}
              </button>
            )
          })}
        </div>
      </div>

      {/* Row 2: Loader + Gameplay Tags */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-2 pt-2.5 border-t border-slate-100">
        <span className="text-xs font-bold text-slate-500 w-20 shrink-0 hidden sm:inline-block sm:pt-1">
          加载器与玩法
        </span>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 flex-1">
          {/* Loaders */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
            {LOADER_OPTIONS.map((loader) => {
              const active = selectedLoader === loader
              if (loader === '全部') {
                return (
                  <button
                    key={loader}
                    type="button"
                    onClick={() => onSelectLoader(loader)}
                    className={`shrink-0 px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FB7299] text-white font-semibold shadow-xs'
                        : 'bg-[#F1F2F3] text-slate-600 font-medium hover:bg-slate-200/80'
                    }`}
                  >
                    全部加载器
                  </button>
                )
              }
              return (
                <button
                  key={loader}
                  type="button"
                  onClick={() => onSelectLoader(active ? '全部' : loader)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#18191C] text-white border-[#18191C] shadow-xs'
                      : `${getLoaderBadgeClass(loader)} hover:opacity-85`
                  }`}
                >
                  {loader}
                </button>
              )
            })}
          </div>

          <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />

          {/* Gameplay Tags */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
            {GAMEPLAY_OPTIONS.map((tag) => {
              const active = selectedTag === tag
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(active ? null : tag)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                    active
                      ? 'bg-[#3DA35D] text-white font-semibold shadow-xs'
                      : 'bg-[#F1F2F3] text-slate-600 font-medium hover:bg-[#FB7299]/10 hover:text-[#FB7299]'
                  }`}
                >
                  {tag}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Count + Original Switch + Sort Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-500">
            {bookmarksOnly ? '我的想玩中' : '共筛选出'}{' '}
            <strong className="text-[#18191C] font-bold">{filteredCount}</strong> 个整合包发布视频
          </span>

          <button
            type="button"
            onClick={onToggleOriginalOnly}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer ${
              originalOnly
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                : 'bg-[#F6F7F8] text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${originalOnly ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span>仅看原创/自制</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#FB7299] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>重置</span>
            </button>
          )}
        </div>

        {/* Sort Segmented Control */}
        <div className="inline-flex items-center bg-[#F1F2F3] p-1 rounded-lg self-start sm:self-auto overflow-x-auto max-w-full">
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSortChange(opt.key)}
                className={`shrink-0 px-2.5 sm:px-3 py-1 rounded-md text-xs transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#FB7299] font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:text-[#18191C]'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
