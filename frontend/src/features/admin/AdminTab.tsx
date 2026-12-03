import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import * as adminApi from './adminApi'
import type { AdminSummary } from './adminApi'
import { PageHeader } from '../../components/ui'
import { useNoticeStore, useToken } from '../../app/store'
import { UsersPanel } from './UsersPanel'
import { ProfessorsPanel } from './ProfessorsPanel'
import { ContentPanel } from './ContentPanel'
import { CatalogPanel } from './CatalogPanel'

const sections = [
  { id: 'admin-users', label: 'Users' },
  { id: 'admin-professors', label: 'Professors' },
  { id: 'admin-countries', label: 'Countries' },
  { id: 'admin-universities', label: 'Universities' },
  { id: 'admin-departments', label: 'Departments' },
  { id: 'admin-programs', label: 'Programmes' },
  { id: 'admin-funding', label: 'Funding' },
  { id: 'admin-visas', label: 'Visas' },
  { id: 'admin-professor-details', label: 'Publications & interests' },
  { id: 'admin-news', label: 'News' },
  { id: 'admin-ads', label: 'Advertisements' },
  { id: 'admin-information', label: 'Information' },
  { id: 'admin-opportunities', label: 'Opportunities' },
]

export function AdminTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const [summary, setSummary] = useState<AdminSummary | null>(null)

  useEffect(() => {
    adminApi.getSummary(token).then(setSummary).catch(err)
  }, [token])

  const stats = [
    { label: 'Accounts', value: summary?.users ?? '—' },
    { label: 'Administrators', value: summary?.admins ?? '—' },
    { label: 'Professors', value: summary?.professors ?? '—' },
    { label: 'Universities', value: summary?.universities ?? '—' },
    { label: 'News items', value: summary?.news ?? '—' },
  ]

  return (
    <div className="stack">
      <PageHeader
        index={<><ShieldCheck size={12} aria-hidden="true" /> 10 / Operations</>}
        title="Administration"
        description="Accounts, catalog records, and home-page content. Changes apply immediately; hidden professors leave student search and matching."
      />

      <section className="ledger" aria-label="Catalog totals">
        {stats.map(stat => (
          <div key={stat.label} className="ledger-item">
            <span className="ledger-label">{stat.label}</span>
            <span className="ledger-value">{stat.value}</span>
          </div>
        ))}
      </section>

      <nav className="admin-index" aria-label="Admin sections">
        {sections.map(section => (
          <a key={section.id} href={`#${section.id}`}>
            {section.label}
          </a>
        ))}
      </nav>

      <div id="admin-users" className="admin-section">
        <UsersPanel token={token} show={show} err={err} />
      </div>
      <div id="admin-professors" className="admin-section">
        <ProfessorsPanel token={token} show={show} err={err} />
      </div>
      <div className="admin-section">
        <CatalogPanel token={token} show={show} err={err} />
      </div>
      <ContentPanel token={token} show={show} err={err} />
    </div>
  )
}
