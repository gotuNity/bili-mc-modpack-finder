import {
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Play,
  Share2,
  Star,
  ThumbsUp,
  User,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import type { ModpackVideo } from '../types/modpack'
import {
  formatCount,
  formatRelativeTime,
  getLoaderBadgeClass,
} from '../utils/format'

interface ModpackDetailModalProps {
  item: ModpackVideo | null
  bookmarked: boolean
  onClose: () => void
  onToggleBookmark: (bvid: string) => void
  onJumpVideo: (bvid: string) => void
  onJumpSpace: (mid: number, name: string) => void
  onCopyBvid: (bvid: string) => void
  onShareItem: (item: ModpackVideo) => void
}

export function ModpackDetailModal({
  item,
  bookmarked,
  onClose,
  onToggleBookmark,
  onJumpVideo,
  onJumpSpace,
  onCopyBvid,
  onShareItem,
}: ModpackDetailModalProps) {
  useEffect(() => {
    if (!item) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [item, onClose])

  if (!item) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[90vh] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Top Cover Header */}
        <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full bg-slate-900 shrink-0 overflow-hidden">
          {item.cover && (
            <img
              src={item.cover}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-95"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30" />

          {/* Close & Share Controls */}
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onShareItem(item)}
              aria-label="分享整合包"
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(item.bvid)}
              aria-label={bookmarked ? '取消收藏' : '加入想玩'}
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-xs cursor-pointer ${
                bookmarked ? 'bg-[#FB7299] text-white' : 'bg-black/45 hover:bg-black/65 text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${bookmarked ? 'fill-white' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Meta on Cover */}
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3DA35D] text-white text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                发布置信度 {item.releaseScore}
              </span>
              {item.isOriginal && (
                <span className="px-2 py-0.5 rounded-full bg-[#FB7299] text-white text-[11px] font-bold">
                  原创/自制
                </span>
              )}
            </div>
            <span className="px-2 py-0.5 rounded bg-black/55 text-xs tabular-nums">
              {item.durationText}
            </span>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Title & Stats */}
          <div className="space-y-2">
            <h2 className="text-base sm:text-lg font-extrabold text-[#18191C] leading-snug">
              {item.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Play className="w-3.5 h-3.5 text-slate-400" />
                {formatCount(item.stats.view)} 播放
              </span>
              <span className="inline-flex items-center gap-1">
                <ThumbsUp className="w-3.5 h-3.5 text-slate-400" />
                {formatCount(item.stats.like)} 点赞
              </span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-slate-400" />
                {formatCount(item.stats.favorite)} 收藏
              </span>
              <span>发布于 {formatRelativeTime(item.pubdate)}</span>
              <button
                type="button"
                onClick={() => onCopyBvid(item.bvid)}
                className="inline-flex items-center gap-1 text-[#FB7299] hover:underline font-medium cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {item.bvid}
              </button>
            </div>
          </div>

          {/* Structured Modpack Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[#F6F7F8] rounded-xl p-3 border border-[#E3E5E7]">
            <div>
              <div className="text-[11px] text-slate-500 mb-1">MC 版本</div>
              <div className="flex flex-wrap gap-1">
                {item.mcVersions.length > 0 ? (
                  item.mcVersions.map((v) => (
                    <span
                      key={v}
                      className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      {v}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">见视频简介</span>
                )}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-1">模组加载器</div>
              <div className="flex flex-wrap gap-1">
                {item.loaders.length > 0 ? (
                  item.loaders.map((l) => (
                    <span
                      key={l}
                      className={`px-2 py-0.5 rounded border text-xs font-semibold ${getLoaderBadgeClass(l)}`}
                    >
                      {l}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">见视频简介</span>
                )}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-500 mb-1">识别到的获取方式</div>
              <div className="flex flex-wrap gap-1">
                {item.downloadChannels.length > 0 ? (
                  item.downloadChannels.slice(0, 3).map((ch) => (
                    <span
                      key={ch}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FB7299]/10 text-[#FB7299] text-xs font-medium"
                    >
                      <Download className="w-3 h-3" />
                      {ch}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">点击去B站查看简介/评论</span>
                )}
              </div>
            </div>
          </div>

          {/* Gameplay Tags */}
          {item.gameplayTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {item.gameplayTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-full bg-[#F1F2F3] text-slate-700 text-xs font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Description Preview */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-600">视频简介摘要（含获取提示）</div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-wrap bg-[#F6F7F8] rounded-xl p-3 border border-slate-100 max-h-40 overflow-y-auto">
              {item.description || 'UP主未填写详细简介，请点击下方按钮前往 B站视频页查看置顶评论与详情。'}
            </p>
            <p className="text-[11px] text-slate-400">
              提示：遵循 B站 Toy 规范，本页不直接跳转外部网盘链接，请点击下方按钮直达 B站原视频查看简介或置顶评论获取整合包。
            </p>
          </div>
        </div>

        {/* Fixed Bottom Action Bar */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E3E5E7] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onJumpSpace(item.author.mid, item.author.name)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F1F2F3] hover:bg-slate-200/80 text-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            <User className="w-4 h-4" />
            <span className="max-w-[96px] truncate">{item.author.name}</span>
          </button>

          <button
            type="button"
            onClick={() => onJumpVideo(item.bvid)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FB7299] hover:bg-[#e86289] text-white text-sm font-bold shadow-sm transition-all active:scale-[0.99] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>去 B站看视频 · 获取整合包</span>
          </button>
        </div>
      </div>
    </div>
  )
}
