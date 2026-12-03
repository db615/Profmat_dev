import { useEffect } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import type { Tab } from '../../app/navigation'
import { paths } from '../../app/navigation'
import { useToken } from '../../app/store'
import { PageHeader, Panel, Empty, Tag } from '../../components/ui'
import { labelFor } from '../../app/constants'
import { fmtDate } from '../../lib/format'
import { useApplicationsStore } from '../applications/store'
import { useCatalogStore } from '../catalog/store'
import { useChecklistsStore } from '../checklists/store'
import { useMatchesStore } from '../matches/store'
import { useOutreachStore } from '../outreach/store'
import { useStrategyStore } from '../strategy/store'

function dateParts(value?: string | null) {
  if (!value) return { day: '—', month: '—' }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return { day: '—', month: '—' }
  return {
    day: parsed.toLocaleDateString(undefined, { day: '2-digit' }),
    month: parsed.toLocaleDateString(undefined, { month: 'short' }),
  }
}

export function Dashboard() {
  const token = useToken()
  const navigate = useNavigate()
  const setTab = (tab: Tab) => navigate(paths[tab])
  const {
    home,
    homeStatus,
    loadHome,
  } = useCatalogStore(useShallow(state => ({
    home: state.home,
    homeStatus: state.homeStatus,
    loadHome: state.loadHome,
  })))
  const { professorMatches, loadMatches } = useMatchesStore(useShallow(state => ({
    professorMatches: state.professors,
    loadMatches: state.loadProfessors,
  })))
  const { applicationRecords, loadApplications } = useApplicationsStore(useShallow(state => ({
    applicationRecords: state.applications,
    loadApplications: state.loadApplications,
  })))
  const { outreach, loadThreads } = useOutreachStore(useShallow(state => ({
    outreach: state.threads,
    loadThreads: state.loadThreads,
  })))
  const { checklists, loadChecklists } = useChecklistsStore(useShallow(state => ({
    checklists: state.lists,
    loadChecklists: state.load,
  })))
  const { strategies, loadStrategies } = useStrategyStore(useShallow(state => ({
    strategies: state.strategies,
    loadStrategies: state.load,
  })))

  useEffect(() => {
    void loadHome()
    void loadMatches(token).catch(() => {})
    void loadApplications(token).catch(() => {})
    void loadThreads(token).catch(() => {})
    void loadChecklists(token).catch(() => {})
    void loadStrategies(token).catch(() => {})
  }, [token, loadHome, loadMatches, loadApplications, loadThreads, loadChecklists, loadStrategies])

  const offline = homeStatus === 'error'
  const applications = (applicationRecords || []).filter((item: any) => !item.archived_at)
  const deadlines = [...applications]
    .filter((item: any) => item.deadline)
    .sort((a: any, b: any) => String(a.deadline).localeCompare(String(b.deadline)))
    .slice(0, 4)
  const openTasks = (checklists || []).flatMap((list: any) =>
    (list.items || []).filter((item: any) => item.status !== 'COMPLETED').map((item: any) => ({ ...item, list })),
  )
  const strategy = (strategies || [])[0]
  const stats = [
    {
      label: 'Professor matches',
      value: professorMatches?.length || 0,
      meta: 'scored against your profile',
      tab: 'matches' as Tab,
    },
    {
      label: 'Active applications',
      value: applications.length,
      meta: 'in the pipeline',
      tab: 'applications' as Tab,
    },
    {
      label: 'Outreach threads',
      value: outreach?.length || 0,
      meta: 'conversations logged',
      tab: 'outreach' as Tab,
    },
    {
      label: 'Open tasks',
      value: openTasks.length,
      meta: 'across checklists',
      tab: 'checklists' as Tab,
    },
    {
      label: 'Strategies',
      value: strategies?.length || 0,
      meta: 'plans generated',
      tab: 'strategy' as Tab,
    },
  ]

  return (
    <div className="dashboard">
      {offline && (
        <div className="form-alert error" role="alert">
          <span>The desk could not reach the server. Figures below may be incomplete.</span>
        </div>
      )}
      <PageHeader
        index="00 / Desk"
        title="Your application desk"
        description="A working view of the people, deadlines, and next actions that move your applications forward."
        actions={
          <>
            <button className="primary-button" onClick={() => setTab('professors')}>
              <Search size={16} aria-hidden="true" /> Find professors
            </button>
            <button className="secondary-button" onClick={() => setTab('matches')}>
              View matches
            </button>
          </>
        }
      />

      <section className="ledger" aria-label="Application overview">
        {stats.map(stat => (
          <button key={stat.label} className="ledger-item" onClick={() => setTab(stat.tab)}>
            <span className="ledger-label">{stat.label}</span>
            <span className="ledger-value">{stat.value}</span>
            <span className="ledger-meta">{stat.meta}</span>
          </button>
        ))}
      </section>

      <div className="dashboard-grid">
        <Panel
          title="Next deadlines"
          subtitle="Applications that need attention"
          action={
            <button className="link-button" onClick={() => setTab('applications')}>
              All applications <ArrowRight size={14} aria-hidden="true" />
            </button>
          }
        >
          {deadlines.length === 0 && (
            <Empty>No application deadlines yet. Create one from the Applications tab.</Empty>
          )}
          {deadlines.map((item: any) => {
            const when = dateParts(item.deadline)
            return (
              <div key={item.id} className="deadline-row">
                <div className="date-stamp" aria-hidden="true">
                  <span className="day">{when.day}</span>
                  <span className="month">{when.month}</span>
                </div>
                <div>
                  <strong>{item.application_type ? `${item.application_type} application` : 'Application'}</strong>
                  <p>
                    {fmtDate(item.deadline)} · Stage {labelFor(item.stage)}
                  </p>
                </div>
                <Tag>{item.application_reference || 'Target'}</Tag>
              </div>
            )
          })}
        </Panel>

        <Panel
          title="Open tasks"
          subtitle="From your checklists"
          action={
            <button className="link-button" onClick={() => setTab('checklists')}>
              Open <ArrowRight size={14} aria-hidden="true" />
            </button>
          }
        >
          {openTasks.length === 0 && <Empty>All tasks are complete.</Empty>}
          {openTasks.slice(0, 6).map((item: any) => (
            <button key={item.id} className="check-row" onClick={() => setTab('checklists')}>
              <span>{item.title}</span>
              <span className="folio">{item.list.title}</span>
            </button>
          ))}
        </Panel>
      </div>

      <div className="dashboard-grid">
        <Panel
          title="Funding watch"
          subtitle="Scholarships and fellowships in the catalog"
          action={
            <button className="link-button" onClick={() => setTab('universities')}>
              Browse <ArrowRight size={14} aria-hidden="true" />
            </button>
          }
        >
          {(home?.featured_funding || []).length === 0 && <Empty>No featured funding yet.</Empty>}
          {(home?.featured_funding || []).slice(0, 4).map((item: any) => {
            const when = dateParts(item.deadline)
            return (
              <div key={item.id} className="deadline-row">
                <div className="date-stamp" aria-hidden="true">
                  <span className="day">{when.day}</span>
                  <span className="month">{when.month}</span>
                </div>
                <div>
                  <strong>{item.title}</strong>
                  <p>
                    {item.funding_type || 'Funding'} · {item.amount || 'See details'}
                  </p>
                </div>
                {item.application_url ? (
                  <a className="link-button" href={item.application_url} target="_blank" rel="noreferrer">
                    Open
                  </a>
                ) : (
                  <Tag>Funding</Tag>
                )}
              </div>
            )
          })}
        </Panel>

        <Panel
          title="Strategy note"
          subtitle="Generated from your profile and targets"
          action={
            strategy ? (
              <button className="link-button" onClick={() => setTab('strategy')}>
                Full plan <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : undefined
          }
        >
          {!strategy && (
            <Empty>Generate a strategy after adding an application or outreach thread.</Empty>
          )}
          {strategy && (
            <>
              <blockquote className="pullquote">
                {String(strategy.strategy || '').slice(0, 260)}
                {String(strategy.strategy || '').length > 260 ? '…' : ''}
              </blockquote>
              <p className="muted" style={{ fontSize: 12.5 }}>
                {strategy.recommended_timeline}
              </p>
              <Tag>{strategy.model_version}</Tag>
            </>
          )}
        </Panel>
      </div>

      <div className="dashboard-grid">
        <Panel title="Reading room" subtitle="News and announcements">
          {(home?.news || []).length === 0 && <Empty>No news yet.</Empty>}
          {(home?.news || []).slice(0, 4).map((item: any) => (
            <div key={item.id} className="reading-row">
              <span className="reading-date">{fmtDate(item.published_at)}</span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.content}</p>
              </div>
              {item.source_url && (
                <a className="link-button" href={item.source_url} target="_blank" rel="noreferrer">
                  Source
                </a>
              )}
            </div>
          ))}
        </Panel>

        <Panel title="Open houses" subtitle="University sessions and advertisements">
          {(home?.advertisements || []).length === 0 && <Empty>No advertisements yet.</Empty>}
          {(home?.advertisements || []).map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
              </div>
              {item.target_url && (
                <a className="link-button" href={item.target_url} target="_blank" rel="noreferrer">
                  Details <ArrowRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
        </Panel>
      </div>
    </div>
  )
}
