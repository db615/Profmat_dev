import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { useNoticeStore, useToken } from '../../app/store'
import { Panel } from '../../components/ui'
import * as adminApi from './adminApi'
import type { AdminSummary } from './adminApi'
import { adminNavItems, adminPaths } from './adminNavigation'

export function AdminOverview() {
  const token = useToken()
  const err = useNoticeStore(state => state.fail)
  const [summary, setSummary] = useState<AdminSummary | null>(null)

  useEffect(() => {
    let active = true
    adminApi
      .getSummary(token)
      .then(result => {
        if (active) setSummary(result)
      })
      .catch(error => {
        if (active) err(error)
      })
    return () => {
      active = false
    }
  }, [token, err])

  const stats = [
    { label: 'Accounts', value: summary?.users ?? '—' },
    { label: 'Administrators', value: summary?.admins ?? '—' },
    { label: 'Professors', value: summary?.professors ?? '—' },
    { label: 'Universities', value: summary?.universities ?? '—' },
    { label: 'News items', value: summary?.news ?? '—' },
  ]

  return (
    <div className="stack">
      <section className="ledger" aria-label="Admin totals">
        {stats.map(stat => (
          <div key={stat.label} className="ledger-item">
            <span className="ledger-label">{stat.label}</span>
            <span className="ledger-value">{stat.value}</span>
          </div>
        ))}
      </section>

      <Panel title="Admin areas" subtitle="Open a section to manage its records.">
        <div className="admin-grid">
          {adminNavItems.filter(item => item.id !== 'overview').map(item => {
            const Icon = item.icon
            return (
              <Link key={item.id} className="admin-card" to={adminPaths[item.id]}>
                <span className="admin-card-icon">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="admin-card-copy">
                  <strong>{item.label}</strong>
                  <span>{item.description}</span>
                </span>
                <ChevronRight className="admin-card-chevron" size={16} aria-hidden="true" />
              </Link>
            )
          })}
        </div>
      </Panel>
    </div>
  )
}
