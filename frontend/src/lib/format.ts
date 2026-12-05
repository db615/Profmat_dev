export function fmtDate(value?: string | null) {
  if (!value) return 'No deadline'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function scoreText(score?: number | null) {
  return `${Math.round((score || 0) * 100)}%`
}

export function chips(text?: string | null) {
  return (text || '')
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .slice(0, 8)
}

/**
 * The matcher reports its evidence as "Matched on keywords: a, b; preferred country (US)."
 * Pull the overlapping research terms so a dossier can state the reason concretely.
 */
export function matchKeywords(explanation?: string | null): string[] {
  if (!explanation) return []
  const match = explanation.match(/keywords:\s*([^;.]+)/i)
  if (!match) return []
  return match[1]
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .slice(0, 6)
}

export function formatBytes(value?: number | null) {
  if (!value) return ''
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * On narrow screens the catalogue stacks the index above the record, so a tap
 * should carry the reader down to the dossier instead of leaving them on the list.
 */
export function revealDetail() {
  if (typeof window === 'undefined') return
  if (!window.matchMedia('(max-width: 760px)').matches) return
  requestAnimationFrame(() => {
    document
      .querySelector('.catalogue-detail')
      ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  })
}
