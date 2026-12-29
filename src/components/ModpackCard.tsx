import { Download, Heart, Play, Star } from 'lucide-react'
import type { ModpackVideo } from '../types/modpack'
import {
  formatCount,
  formatRelativeTime,
  getLoaderOverlayClass,
} from '../utils/format'

interface ModpackCardProps {
  item: ModpackVideo
  bookmarked: boolean
  onToggleBookmark: (bvid: string) => void
  onOpenDetail: (item: ModpackVideo) => void
  onJumpVideo: (bvid: string) => void
}

export function ModpackCard({
  item,
  bookmarked,
  onToggleBookmark,
  onOpenDetail,
  onJumpVideo,
}: ModpackCardProps) {
  const primaryVersion = item.mcVersions[0]
  const primaryLoader = item.loaders[0]
  const primaryChannel = item.downloadChannels[0]

  return (
    <article
      onClick={() => onOpenDetail(item)}
      className="group bg-white rounded-xl border border-[#E3E5E7] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:shadow-[0_6px_20px_rgba(24,25,28,0.08)] hover:border-[#FB7299]/40 transition-all duration-200 flex flex-col cursor-pointer"
    >
      {/* 16:10 Cover Thumbnail */}
      <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
        {item.cover ? (
          <img
            src={item.cover}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-emerald-50 text-emerald-700 text-xs font-medium">
            MC 整合包发布
          </div>
        )}

        {/* Top-Left Floating Badges: MC Version + Loader + Original */}
        <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1 max-w-[78%]">
          {primaryVersion && (
            <span className="px-2 py-0.5 rounded-md bg-[#3DA35D]/95 backdrop-blur-xs text-white text-[11px] font-bold shadow-xs">
              {primaryVersion}
            </span>
          )}
          {primaryLoader && (
            <span
              className={`px-2 py-0.5 rounded-md backdrop-blur-xs text-[11px] font-bold shadow-xs ${getLoaderOverlayClass(primaryLoader)}`}
            >
              {primaryLoader}
            </span>
          )}
          {item.isOriginal && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#FB7299]/95 text-white text-[10px] font-bold shadow-xs">
              原创
            </span>
          )}
        </div>

        {/* Top-Right Bookmark Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onToggleBookmark(item.bvid)
          }}
          aria-label={bookmarked ? '取消想玩收藏' : '加入想玩收藏'}
          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm transition-all active:scale-90 cursor-pointer ${
            bookmarked
              ? 'bg-[#FB7299] text-white shadow-sm'
              : 'bg-black/40 hover:bg-black/60 text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${bookmarked ? 'fill-white' : ''}`} />
        </button>

        {/* Bottom Gradient Stats Overlay */}
        <div className="absolute inset-x-0 bottom-0 pt-7 pb-2 px-2.5 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex items-center justify-between text-white text-[11px] font-medium">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <Play className="w-3 h-3 fill-white" />
              {formatCount(item.stats.view)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Star className="w-3 h-3 fill-white/90" />
              {formatCount(item.stats.favorite)}
            </span>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-black/50 text-[10px] tabular-nums">
            {item.durationText}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-3 sm:p-3.5 flex-1 flex flex-col gap-2">
        <h2 className="text-[14px] font-bold text-[#18191C] leading-snug line-clamp-2 group-hover:text-[#FB7299] transition-colors">
          {item.title}
        </h2>

        {/* Gameplay Tags + Download Channel Hint */}
        <div className="flex flex-wrap items-center gap-1.5">
          {item.gameplayTags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded-full bg-[#F1F2F3] text-slate-600 text-[11px] font-medium"
            >
              {tag}
            </span>
          ))}
          {primaryChannel && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FB7299]/10 text-[#FB7299] text-[11px] font-medium">
              <Download className="w-2.5 h-2.5" />
              {primaryChannel}
            </span>
          )}
        </div>

        {/* Footer: UP Creator + Time + Quick Jump */}
        <div className="mt-auto pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {item.author.face ? (
              <img
                src={item.author.face}
                alt={item.author.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover bg-slate-200 shrink-0"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-[#FB7299]/15 text-[#FB7299] text-[10px] font-bold flex items-center justify-center shrink-0">
                UP
              </div>
            )}
            <span className="text-xs text-slate-600 truncate">{item.author.name}</span>
            <span className="text-[11px] text-slate-400 shrink-0">
              · {formatRelativeTime(item.pubdate)}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onJumpVideo(item.bvid)
            }}
            className="shrink-0 px-2.5 py-1 rounded-full bg-[#FB7299]/10 hover:bg-[#FB7299] text-[#FB7299] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
          >
            去B站看
          </button>
        </div>
      </div>
    </article>
  )
}
