export function formatCount(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0'
  if (num >= 10000) {
    const val = num / 10000
    return `${val >= 100 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}万`
  }
  return num.toLocaleString('zh-CN')
}

export function formatRelativeTime(unixSeconds: number): string {
  if (!unixSeconds) return '近期'
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds)
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}天前`
  const date = new Date(unixSeconds * 1000)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatUpdatedLabel(iso?: string): string {
  if (!iso) return '本地快照'
  const ts = Date.parse(iso)
  if (Number.isNaN(ts)) return '已更新'
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  if (diffMin < 5) return '刚刚更新'
  if (diffMin < 60) return `${diffMin}分钟前更新`
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)}小时前更新`
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} 更新`
}

export function getLoaderBadgeClass(loader: string): string {
  switch (loader) {
    case 'Forge':
      return 'bg-amber-50 text-amber-700 border-amber-200/80'
    case 'Fabric':
      return 'bg-teal-50 text-teal-700 border-teal-200/80'
    case 'NeoForge':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200/80'
    case 'Quilt':
      return 'bg-purple-50 text-purple-700 border-purple-200/80'
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200'
  }
}

export function getLoaderOverlayClass(loader: string): string {
  switch (loader) {
    case 'Forge':
      return 'bg-amber-500/90 text-white'
    case 'Fabric':
      return 'bg-teal-600/90 text-white'
    case 'NeoForge':
      return 'bg-indigo-600/90 text-white'
    case 'Quilt':
      return 'bg-purple-600/90 text-white'
    default:
      return 'bg-slate-700/85 text-white'
  }
}
