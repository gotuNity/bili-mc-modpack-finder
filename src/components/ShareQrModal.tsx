import { QrCode, Share2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchToyQrCode, shareToyPage } from '../services/toyBridge'

interface ShareQrModalProps {
  open: boolean
  title: string
  desc: string
  path?: string
  onClose: () => void
  onToast: (msg: string) => void
}

export function ShareQrModal({
  open,
  title,
  desc,
  path = '',
  onClose,
  onToast,
}: ShareQrModalProps) {
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    void fetchToyQrCode(path).then((url) => {
      if (!active) return
      setQrUrl(url)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [open, path])

  if (!open) return null

  const handleNativeShare = async () => {
    const res = await shareToyPage({ title, desc, path })
    onToast(res.message)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4 text-center"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#18191C]">
            <QrCode className="w-4 h-4 text-[#FB7299]" />
            <span>分享给 MC 好友</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭分享弹窗"
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#F6F7F8] rounded-xl p-5 border border-[#E3E5E7] flex flex-col items-center justify-center min-h-[210px]">
          {loading ? (
            <div className="text-xs text-slate-400">正在生成 B站 Toy 二维码...</div>
          ) : qrUrl ? (
            <img
              src={qrUrl}
              alt="B站 Toy 二维码"
              className="w-44 h-44 rounded-lg bg-white p-2 shadow-xs"
            />
          ) : (
            <div className="space-y-2 text-slate-500">
              <QrCode className="w-12 h-12 mx-auto text-slate-300" />
              <p className="text-xs leading-relaxed">
                当前为本地预览环境；上传至 B站 Toy 平台后，此处将自动调用{' '}
                <code className="px-1 py-0.5 rounded bg-slate-200/70 text-[11px]">toy.getQrCode()</code>{' '}
                生成当前页面的 B站专属扫码卡片。
              </p>
            </div>
          )}
        </div>

        <div className="text-left bg-emerald-50/70 border border-emerald-200/70 rounded-xl p-3">
          <div className="text-xs font-bold text-emerald-800 line-clamp-1">{title}</div>
          <div className="text-[11px] text-emerald-700/80 mt-0.5 line-clamp-2">{desc}</div>
        </div>

        <button
          type="button"
          onClick={handleNativeShare}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#FB7299] hover:bg-[#e86289] text-white text-sm font-bold transition-colors cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
          <span>拉起 B站 App 分享</span>
        </button>
      </div>
    </div>
  )
}
