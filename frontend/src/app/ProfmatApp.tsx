import { useEffect, useRef } from 'react'
import { CheckCircle2, LogOut, Search } from 'lucide-react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { navItems, paths, tabForPath } from './navigation'
import type { NavGroup, Tab } from './navigation'
import { useNoticeStore, useSessionStore } from './store'
import { PageHeader, Panel } from '../components/ui'
import { AdminTab } from '../features/admin/AdminTab'
import { ApplicationsTab } from '../features/applications/ApplicationsTab'
import { ChecklistsTab } from '../features/checklists/ChecklistsTab'
import { CountriesTab } from '../features/countries/CountriesTab'
import { Dashboard } from '../features/dashboard/Dashboard'
import { MatchesTab } from '../features/matches/MatchesTab'
import { OutreachTab } from '../features/outreach/OutreachTab'
import { ProfessorsTab } from '../features/professors/ProfessorsTab'
import { ProfileTab } from '../features/profile/ProfileTab'
import { StrategyTab } from '../features/strategy/StrategyTab'
import { UniversitiesTab } from '../features/universities/UniversitiesTab'

const groups: NavGroup[] = ['Workspace', 'Pipeline', 'Record', 'Operations']

function MissingRoute({ onHome }: { onHome: () => void }) {
  return (
    <div className="stack">
      <PageHeader
        index="404 / Not found"
        title="This page is not in the record"
        description="The address may be mistyped, or the record it pointed to may have been removed."
      />
      <Panel title="Return to the desk">
        <div className="panel-body">
          <div className="row">
            <button className="primary-button" onClick={onHome}>
              Open the desk
            </button>
          </div>
        </div>
      </Panel>
    </div>
  )
}

export default function ProfmatApp({ onLogout }: { onLogout: () => void }) {
  const navigate = useNavigate()
  const location = useLocation()
  const session = useSessionStore(state => state.session)
  const notice = useNoticeStore(state => state.notice)
  const error = useNoticeStore(state => state.error)
  const clearNotices = useNoticeStore(state => state.clear)
  const activeTab = tabForPath(location.pathname)
  const previousTab = useRef<Tab | null>(activeTab)
  const isAdmin = session?.user.role === 'ADMIN'
  const visibleNav = navItems.filter(item => !item.adminOnly || isAdmin)
  const current = navItems.find(item => item.id === activeTab)
  const name = session ? session.user.full_name || session.user.email : ''
  const initial = name.trim().charAt(0).toUpperCase()
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  useEffect(() => {
    document.title = `${current?.label || 'Not found'} · PROFMAT`
  }, [current])

  useEffect(() => {
    if (previousTab.current === activeTab) return
    previousTab.current = activeTab
    clearNotices()
    window.scrollTo({ top: 0 })
  }, [activeTab, clearNotices])

  if (!session) return null

  const go = (tab: Tab) => navigate(paths[tab])

  const navButton = (item: typeof navItems[number]) => {
    const Icon = item.icon
    const active = activeTab === item.id
    return (
      <button
        key={item.id}
        className={`nav-item ${active ? 'active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => go(item.id)}
      >
        <Icon size={15} aria-hidden="true" />
        <span>{item.label}</span>
      </button>
    )
  }

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail-brand">
          <span className="brand-stamp" aria-hidden="true">P</span>
          <div>
            <p className="brand-name">PROFMAT</p>
            <p className="brand-note">Graduate application desk</p>
          </div>
        </div>
        <nav className="rail-nav" aria-label="Workspace">
          {groups.map(group => {
            const items = visibleNav.filter(item => item.group === group)
            if (items.length === 0) return null
            return (
              <div className="nav-group" key={group}>
                <p className="nav-label">{group}</p>
                {items.map(navButton)}
              </div>
            )
          })}
        </nav>
        <div className="rail-user">
          <div className="user-block">
            <span className="user-initial" aria-hidden="true">{initial}</span>
            <div className="user-meta">
              <span className="user-email">{name}</span>
              <span className="user-role">{isAdmin ? 'Administrator' : 'Student'}</span>
            </div>
          </div>
          <button
            className="rail-signout"
            onClick={() => {
              onLogout()
              navigate('/', { replace: true })
            }}
          >
            <span>Sign out</span>
            <LogOut size={14} aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-stamp" aria-hidden="true">P</span>
            <span>PROFMAT</span>
          </div>
          <div className="topbar-context">
            <span className="topbar-kicker">Workspace</span>
            <span className="topbar-sep" aria-hidden="true">/</span>
            <span className="topbar-current">{current?.label || 'Not found'}</span>
          </div>
          <div className="topbar-actions">
            <span className="topbar-date">{today}</span>
            <button className="button button-ghost button-small" onClick={() => go('professors')}>
              <Search size={14} aria-hidden="true" /> Find
            </button>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Workspace">
          {visibleNav.map(navButton)}
        </nav>

        <main className="page">
          {error && (
            <div className="form-alert error" role="alert">
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="form-alert notice" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}
          <Routes>
            <Route path="/" element={<Navigate to={paths.dashboard} replace />} />
            <Route path={paths.dashboard} element={<Dashboard />} />
            <Route path={paths.professors} element={<ProfessorsTab />} />
            <Route path={`${paths.professors}/:professorId`} element={<ProfessorsTab />} />
            <Route path={paths.universities} element={<UniversitiesTab />} />
            <Route path={`${paths.universities}/:universityId`} element={<UniversitiesTab />} />
            <Route path={paths.matches} element={<MatchesTab />} />
            <Route path={paths.applications} element={<ApplicationsTab />} />
            <Route path={`${paths.applications}/new`} element={<ApplicationsTab />} />
            <Route path={paths.outreach} element={<OutreachTab />} />
            <Route path={paths.checklists} element={<ChecklistsTab />} />
            <Route path={paths.strategy} element={<StrategyTab />} />
            <Route path={paths.profile} element={<ProfileTab />} />
            <Route path={paths.countries} element={<CountriesTab />} />
            {isAdmin ? (
              <Route path={paths.admin} element={<AdminTab />} />
            ) : (
              <Route path={paths.admin} element={<Navigate to={paths.dashboard} replace />} />
            )}
            <Route path="*" element={<MissingRoute onHome={() => go('dashboard')} />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
