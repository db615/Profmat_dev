import type { ReactNode } from 'react'
import { scoreText } from '../lib/format'

export function PageHeader({ index, title, description, actions }: {
  index?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        {index && <p className="folio">{index}</p>}
        <h1>{title}</h1>
        {description && <p className="page-lede">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function Panel({ id, title, subtitle, action, children, className = '' }: {
  id?: string
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section id={id} className={`panel ${className}`.trim()}>
      <header className="panel-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'success' | 'danger' }) {
  return <span className={`tag tag-${tone}`}>{children}</span>
}

export function ScoreBar({ score, label = 'Research fit' }: { score?: number | null; label?: string }) {
  const width = Math.min(100, Math.max(0, Math.round((score || 0) * 100)))
  return (
    <div className="score">
      <div className="score-head">
        <span className="label">{label}</span>
        <span className="score-value">{scoreText(score)}</span>
      </div>
      <div className="score-bar" role="img" aria-label={`${label} ${scoreText(score)}`}>
        <span style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}
