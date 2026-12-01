import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  Globe2,
  GraduationCap,
  Mail,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react'
import type { Session } from './api'
import * as api from './profmatApi'
import './App.css'

type Tab =
  | 'dashboard'
  | 'professors'
  | 'universities'
  | 'matches'
  | 'applications'
  | 'outreach'
  | 'checklists'
  | 'strategy'
  | 'profile'
  | 'countries'

const navItems: { id: Tab; label: string; icon: any }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'professors', label: 'Professors', icon: Search },
  { id: 'universities', label: 'Universities', icon: Building2 },
  { id: 'matches', label: 'Matches', icon: Sparkles },
  { id: 'applications', label: 'Applications', icon: FileText },
  { id: 'outreach', label: 'Outreach', icon: Mail },
  { id: 'checklists', label: 'Checklists', icon: CheckCircle2 },
  { id: 'strategy', label: 'Strategy', icon: GraduationCap },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'countries', label: 'Countries', icon: Globe2 },
]

const APPLICATION_STAGES = [
  'SAVED',
  'SHORTLISTED',
  'PREPARING_DOCUMENTS',
  'SUBMITTED',
  'UNDER_REVIEW',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
]

const OUTREACH_STAGES = [
  'RESEARCHING',
  'DRAFTING_EMAIL',
  'SENT',
  'WAITING_FOR_REPLY',
  'REPLIED',
  'INTERVIEW',
  'OFFER',
  'CLOSED',
]

function fmtDate(value?: string | null) {
  if (!value) return 'No deadline'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function scoreText(score?: number | null) {
  return `${Math.round((score || 0) * 100)}%`
}

function chips(text?: string | null) {
  return (text || '')
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .slice(0, 8)
}

function payload(form: HTMLFormElement, numbers: string[] = [], booleans: string[] = []) {
  const data: any = Object.fromEntries(new FormData(form))
  for (const key of numbers) {
    if (data[key] === undefined || data[key] === '') delete data[key]
    else data[key] = Number(data[key])
  }
  for (const key of booleans) data[key] = data[key] === 'on'
  for (const key of Object.keys(data)) {
    if (data[key] === '') delete data[key]
  }
  return data
}

export default function ProfmatApp({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('dashboard')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [focusProfessor, setFocusProfessor] = useState('')
  const [focusUniversity, setFocusUniversity] = useState('')
  const [applicationSeed, setApplicationSeed] = useState('')
  const token = session.accessToken

  const show = (msg: string) => {
    setNotice(msg)
    setError('')
    window.setTimeout(() => setNotice(''), 3000)
  }
  const err = (e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong')

  const openProfessor = (id: string) => {
    setFocusProfessor(id)
    setTab('professors')
  }
  const openUniversity = (id: string) => {
    setFocusUniversity(id)
    setTab('universities')
  }
  const startApplication = (universityId: string) => {
    setApplicationSeed(universityId)
    setTab('applications')
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand">
          <div className="brand-mark">PM</div>
          <div>
            <p className="brand-name">PROFMAT</p>
            <p className="brand-subtitle">Professor matching & planning</p>
          </div>
        </div>
        <nav className="main-nav">
          {navItems.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={`nav-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={16} /> {item.label}
              </button>
            )
          })}
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="user-pill">
            <div className="user-avatar">
              <UserRound size={18} />
            </div>
            <div className="user-meta">
              <span className="user-email">{session.user.full_name || session.user.email}</span>
              <span className="user-role">{session.user.role === 'ADMIN' ? 'Administrator' : 'Student'}</span>
            </div>
          </div>
          <button className="ghost-button" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>
      <main
        style={{
          width: 'min(1200px, calc(100% - 48px))',
          margin: '0 auto',
          padding: '32px 0 80px',
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        {error && (
          <div className="form-alert error">
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="form-alert notice">
            <CheckCircle2 size={18} />
            <span>{notice}</span>
          </div>
        )}
        {tab === 'dashboard' && <Dashboard token={token} setTab={setTab} />}
        {tab === 'professors' && (
          <ProfessorsTab token={token} show={show} err={err} focusId={focusProfessor} />
        )}
        {tab === 'universities' && (
          <UniversitiesTab
            token={token}
            err={err}
            focusId={focusUniversity}
            openProfessor={openProfessor}
            startApplication={startApplication}
            setTab={setTab}
          />
        )}
        {tab === 'matches' && (
          <MatchesTab
            token={token}
            show={show}
            err={err}
            openProfessor={openProfessor}
            openUniversity={openUniversity}
            startApplication={startApplication}
          />
        )}
        {tab === 'applications' && (
          <ApplicationsTab token={token} show={show} err={err} seedUniversityId={applicationSeed} />
        )}
        {tab === 'outreach' && <OutreachTab token={token} show={show} err={err} />}
        {tab === 'checklists' && <ChecklistsTab token={token} show={show} err={err} />}
        {tab === 'strategy' && <StrategyTab token={token} show={show} err={err} />}
        {tab === 'profile' && <ProfileTab token={token} show={show} err={err} />}
        {tab === 'countries' && <CountriesTab err={err} />}
      </main>
    </div>
  )
}

function Panel({ title, subtitle, action, children }: any) {
  return (
    <section className="panel">
      <header className="section-header" style={{ padding: '22px 28px 0' }}>
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      <div style={{ padding: '14px 28px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {children}
      </div>
    </section>
  )
}

function Empty({ children }: any) {
  return <div className="empty-state">{children}</div>
}

function Tag({ children }: any) {
  return <span className="tag">{children}</span>
}

function ScoreBar({ score }: { score?: number | null }) {
  const width = Math.min(100, Math.max(0, Math.round((score || 0) * 100)))
  return (
    <div className="score-wrap">
      <div className="score-bar">
        <span style={{ width: `${width}%` }} />
      </div>
      <strong className="score-value">{scoreText(score)}</strong>
    </div>
  )
}

function Dashboard({ token, setTab }: any) {
  const [data, setData] = useState<any>({})
  useEffect(() => {
    Promise.all([
      api.getHome().catch(() => null),
      api.getHomeSummary().catch(() => null),
      api.getProfessorMatches(token).catch(() => []),
      api.getApplications(token).catch(() => []),
      api.getOutreach(token).catch(() => []),
      api.getChecklists(token).catch(() => []),
      api.getStrategies(token).catch(() => []),
    ]).then(([home, summary, matches, applications, outreach, checklists, strategies]) =>
      setData({ home, summary, matches, applications, outreach, checklists, strategies }),
    )
  }, [token])

  const applications = (data.applications || []).filter((item: any) => !item.archived_at)
  const deadlines = [...applications]
    .filter((item: any) => item.deadline)
    .sort((a: any, b: any) => String(a.deadline).localeCompare(String(b.deadline)))
    .slice(0, 4)
  const openTasks = (data.checklists || []).flatMap((list: any) =>
    (list.items || []).filter((item: any) => item.status !== 'COMPLETED').map((item: any) => ({ ...item, list })),
  )
  const stats = [
    { label: 'Professor matches', value: data.matches?.length || 0, icon: Sparkles, tab: 'matches' as Tab },
    { label: 'Active applications', value: applications.length, icon: FileText, tab: 'applications' as Tab },
    { label: 'Outreach threads', value: data.outreach?.length || 0, icon: Mail, tab: 'outreach' as Tab },
    { label: 'Open tasks', value: openTasks.length, icon: CheckCircle2, tab: 'checklists' as Tab },
    { label: 'Strategies', value: data.strategies?.length || 0, icon: GraduationCap, tab: 'strategy' as Tab },
  ]

  return (
    <div className="dashboard">
      <header className="dashboard-hero">
        <div>
          <span className="eyebrow">
            <GraduationCap size={16} /> Your graduate application command centre
          </span>
          <h1>Find supervisors, track applications, and act on a plan</h1>
          <p>
            PROFMAT matches your research profile to professors and universities, then keeps outreach,
            documents, deadlines, and a generated application strategy in one place.
          </p>
        </div>
        <div className="hero-actions">
          <button className="primary-button" onClick={() => setTab('professors')}>
            <Search size={18} /> Find professors <ArrowRight size={18} />
          </button>
          <button className="secondary-button" onClick={() => setTab('matches')}>
            <Sparkles size={18} /> View matches
          </button>
        </div>
      </header>

      <div className="stats-grid">
        {stats.map(stat => {
          const Icon = stat.icon
          return (
            <button key={stat.label} className="stat-card" onClick={() => setTab(stat.tab)}>
              <div className="stat-icon">
                <Icon size={22} />
              </div>
              <div>
                <p className="stat-label">{stat.label}</p>
                <p className="stat-value">{stat.value}</p>
              </div>
              <ArrowRight size={18} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
            </button>
          )
        })}
      </div>

      <div className="split-2">
        <Panel title="Upcoming deadlines" subtitle="Applications that need attention">
          {deadlines.length === 0 && <Empty>No application deadlines yet. Create one from the Applications tab.</Empty>}
          {deadlines.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{fmtDate(item.deadline)}</strong>
                <p className="muted">Stage: {item.stage}</p>
              </div>
              <Tag>{item.application_type || 'Application'}</Tag>
            </div>
          ))}
        </Panel>
        <Panel title="Open tasks" subtitle="From your checklists">
          {openTasks.length === 0 && <Empty>All tasks are complete. Nice work.</Empty>}
          {openTasks.slice(0, 6).map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">{item.list.title}</p>
              </div>
              <Tag>{item.status || 'TODO'}</Tag>
            </div>
          ))}
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="Featured funding" subtitle="Deadlines from the catalog">
          {(data.home?.featured_funding || []).length === 0 && <Empty>No featured funding yet.</Empty>}
          {(data.home?.featured_funding || []).map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">
                  {item.funding_type} • {item.amount || 'See details'}
                </p>
              </div>
              <Tag>{fmtDate(item.deadline)}</Tag>
            </div>
          ))}
        </Panel>
        <Panel title="Strategy preview" subtitle="Generated from your profile and targets">
          {(data.strategies || []).length === 0 && (
            <Empty>Generate a strategy after adding an application or outreach thread.</Empty>
          )}
          {(data.strategies || []).slice(0, 1).map((item: any) => (
            <div key={item.id} className="stack">
              <Tag>{item.model_version}</Tag>
              <p className="muted">{item.strategy}</p>
              <p className="muted">{item.recommended_timeline}</p>
              <button className="link-button" onClick={() => setTab('strategy')}>
                Open full strategy <ArrowRight size={16} />
              </button>
            </div>
          ))}
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="News" subtitle="Opportunities and announcements">
          {(data.home?.news || []).length === 0 && <Empty>No news yet.</Empty>}
          {(data.home?.news || []).slice(0, 4).map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">{item.content}</p>
              </div>
              <Newspaper size={18} />
            </div>
          ))}
        </Panel>
        <Panel title="University advertisements" subtitle="Open houses and information sessions">
          {(data.home?.advertisements || []).length === 0 && <Empty>No advertisements yet.</Empty>}
          {(data.home?.advertisements || []).map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">{item.description}</p>
              </div>
              {item.target_url && (
                <a className="link-button" href={item.target_url} target="_blank" rel="noreferrer">
                  Details <ArrowRight size={16} />
                </a>
              )}
            </div>
          ))}
        </Panel>
      </div>
    </div>
  )
}

function ProfessorsTab({ token, show, err, focusId }: any) {
  const [filters, setFilters] = useState<any>({ countries: [], universities: [] })
  const [q, setQ] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [country, setCountry] = useState('')
  const [university, setUniversity] = useState('')
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<any>(null)
  const [match, setMatch] = useState<any>(null)
  const [opportunities, setOpportunities] = useState<any>({ funding: [], programs: [] })
  const [related, setRelated] = useState<any[]>([])
  const [saved, setSaved] = useState<any[]>([])

  const loadSaved = () => api.getSavedProfessors(token).then(setSaved).catch(() => {})

  useEffect(() => {
    api.getProfessorFilters().then(setFilters).catch(() => {})
    loadSaved()
  }, [token])

  useEffect(() => {
    api
      .searchProfessors({ q: submitted, country_code: country, university_id: university, limit: 50 })
      .then(result => {
        setList(result.items)
        setTotal(result.total)
      })
      .catch(err)
  }, [submitted, country, university])

  useEffect(() => {
    if (focusId) setSelectedId(focusId)
  }, [focusId])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setMatch(null)
      return
    }
    Promise.all([
      api.getProfessor(selectedId),
      api.getProfessorMatchDetails(selectedId, token),
      api.getProfessorOpportunities(selectedId),
      api.getRelatedProfessors(selectedId),
    ])
      .then(([professor, score, opps, relatives]) => {
        setDetail(professor)
        setMatch(score)
        setOpportunities(opps)
        setRelated(relatives)
      })
      .catch(err)
  }, [selectedId, token])

  const save = async () => {
    try {
      await api.saveProfessor(token, { professor_id: selectedId })
      show('Professor saved')
      loadSaved()
    } catch (e) {
      err(e)
    }
  }

  const unsave = async (id: string) => {
    try {
      await api.deleteSavedProfessor(token, id)
      show('Removed from saved professors')
      loadSaved()
    } catch (e) {
      err(e)
    }
  }

  const startOutreach = async () => {
    try {
      await api.createOutreach(token, {
        professor_id: selectedId,
        purpose: `Discuss a research position in ${detail?.research_areas || 'your group'}`,
      })
      show('Outreach thread created')
    } catch (e) {
      err(e)
    }
  }

  const savedIds = new Set(saved.map((item: any) => item.professor_id))

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Professors</h1>
          <p>Search the catalog, inspect research fit, and start a conversation.</p>
        </div>
        <Tag>{total} professors</Tag>
      </header>

      <form
        className="toolbar"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault()
          setSubmitted(q.trim())
        }}
      >
        <input
          value={q}
          onChange={event => setQ(event.target.value)}
          placeholder="Search name, research area, university…"
          style={{ flex: '1 1 260px' }}
        />
        <select value={country} onChange={event => setCountry(event.target.value)}>
          <option value="">All countries</option>
          {filters.countries?.map((item: any) => (
            <option key={item.country_code} value={item.country_code}>
              {item.name}
            </option>
          ))}
        </select>
        <select value={university} onChange={event => setUniversity(event.target.value)}>
          <option value="">All universities</option>
          {filters.universities?.map((item: any) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <button className="primary-button">
          <Search size={18} /> Search
        </button>
      </form>

      <div className="split-2">
        <div className="stack">
          {list.length === 0 && <Empty>No professors match these filters.</Empty>}
          {list.map((item: any) => (
            <button
              key={item.id}
              className={`card card-button ${selectedId === item.id ? 'selected' : ''}`}
              onClick={() => setSelectedId(item.id)}
            >
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{item.name}</strong>
                {savedIds.has(item.id) && <Bookmark size={16} />}
              </div>
              <p className="muted">
                {item.designation || 'Faculty'} • {item.university?.name}
              </p>
              <div className="chips">
                {chips(item.research_areas).map(area => (
                  <span key={area} className="chip">
                    {area}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>

        <div className="stack">
          {!detail && <Panel title="Professor detail" subtitle="Select a professor to see fit and opportunities"><Empty>No professor selected.</Empty></Panel>}
          {detail && (
            <Panel
              title={detail.name}
              subtitle={`${detail.designation || 'Faculty'} • ${detail.university?.name}`}
              action={<Tag>{detail.university?.country_code}</Tag>}
            >
              <ScoreBar score={match?.match_score} />
              <p className="muted">{match?.explanation}</p>
              <div className="chips">
                {chips(detail.research_areas).map((area: string) => (
                  <span key={area} className="chip">
                    {area}
                  </span>
                ))}
              </div>
              {detail.email && <p className="muted">Email: {detail.email}</p>}
              <div className="row">
                <button className="primary-button" onClick={startOutreach}>
                  <Mail size={18} /> Start outreach
                </button>
                <button className="secondary-button" onClick={save}>
                  <Bookmark size={18} /> Save
                </button>
                {detail.profile_url && (
                  <a className="link-button" href={detail.profile_url} target="_blank" rel="noreferrer">
                    Profile <ArrowRight size={16} />
                  </a>
                )}
              </div>
              <div>
                <h3>Funding at this university</h3>
                {(opportunities.funding || []).length === 0 && <p className="muted">No funding listed.</p>}
                {(opportunities.funding || []).map((item: any) => (
                  <div key={item.id} className="list-row">
                    <div>
                      <strong>{item.title}</strong>
                      <p className="muted">{item.amount}</p>
                    </div>
                    <Tag>{fmtDate(item.deadline)}</Tag>
                  </div>
                ))}
              </div>
              <div>
                <h3>Related professors</h3>
                <div className="chips">
                  {related.map((item: any) => (
                    <button key={item.id} className="chip chip-button" onClick={() => setSelectedId(item.id)}>
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>

      <Panel title="Saved professors" subtitle="Your shortlist">
        {saved.length === 0 && <Empty>Save professors to keep a shortlist.</Empty>}
        {saved.map((item: any) => (
          <div key={item.id} className="list-row">
            <div>
              <strong>{item.professor?.name}</strong>
              <p className="muted">
                {item.professor?.university?.name} • {item.note || 'Saved for later'}
              </p>
            </div>
            <button className="ghost-button" onClick={() => unsave(item.id)}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </Panel>
    </div>
  )
}

function UniversitiesTab({ token, err, focusId, openProfessor, startApplication, setTab }: any) {
  const [countries, setCountries] = useState<any[]>([])
  const [country, setCountry] = useState('')
  const [universities, setUniversities] = useState<any[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<any>(null)
  const [programs, setPrograms] = useState<any[]>([])
  const [professors, setProfessors] = useState<any[]>([])
  const [funding, setFunding] = useState<any[]>([])
  const [matches, setMatches] = useState<any[]>([])

  useEffect(() => {
    api.getCountries().then(setCountries).catch(err)
    api.getUniversityMatches(token).then(setMatches).catch(() => {})
  }, [token])

  useEffect(() => {
    api.getUniversities({ country_code: country }).then(setUniversities).catch(err)
  }, [country])

  useEffect(() => {
    if (focusId) setSelectedId(focusId)
  }, [focusId])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    Promise.all([
      api.getUniversity(selectedId),
      api.getPrograms(selectedId),
      api.getUniversityProfessors(selectedId),
      api.getFunding(selectedId),
    ])
      .then(([university, programList, professorList, fundingList]) => {
        setDetail(university)
        setPrograms(programList)
        setProfessors(professorList)
        setFunding(fundingList)
      })
      .catch(err)
  }, [selectedId])

  const match = matches.find((item: any) => item.university_id === selectedId)

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Universities</h1>
          <p>Explore programs, supervisors, funding, and your match score.</p>
        </div>
        <select value={country} onChange={event => setCountry(event.target.value)}>
          <option value="">All countries</option>
          {countries.map((item: any) => (
            <option key={item.country_code} value={item.country_code}>
              {item.name}
            </option>
          ))}
        </select>
      </header>

      <div className="split-2">
        <div className="stack">
          {universities.map((item: any) => (
            <button
              key={item.id}
              className={`card card-button ${selectedId === item.id ? 'selected' : ''}`}
              onClick={() => setSelectedId(item.id)}
            >
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{item.name}</strong>
                <Tag>{item.country_code}</Tag>
              </div>
              <p className="muted">
                {item.ranking || 'Ranking not listed'} • {item.description}
              </p>
            </button>
          ))}
        </div>

        <div className="stack">
          {!detail && <Panel title="University detail" subtitle="Select a university"><Empty>No university selected.</Empty></Panel>}
          {detail && (
            <Panel
              title={detail.name}
              subtitle={`${detail.country_code} • ${detail.ranking || 'Ranking not listed'}`}
              action={
                <button className="primary-button" onClick={() => startApplication(detail.id)}>
                  <Plus size={18} /> Apply
                </button>
              }
            >
              {match && (
                <>
                  <ScoreBar score={match.match_score} />
                  <p className="muted">{match.explanation}</p>
                </>
              )}
              <p className="muted">{detail.description}</p>
              <div>
                <h3>Programs</h3>
                {programs.length === 0 && <p className="muted">No programs listed.</p>}
                {programs.map((item: any) => (
                  <div key={item.id} className="list-row">
                    <div>
                      <strong>{item.name}</strong>
                      <p className="muted">{item.field_of_study || item.degree_level}</p>
                    </div>
                    <Tag>{fmtDate(item.application_deadline)}</Tag>
                  </div>
                ))}
              </div>
              <div>
                <h3>Professors</h3>
                <div className="chips">
                  {professors.map((item: any) => (
                    <button key={item.id} className="chip chip-button" onClick={() => openProfessor(item.id)}>
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3>Funding</h3>
                {funding.length === 0 && <p className="muted">No funding listed.</p>}
                {funding.map((item: any) => (
                  <div key={item.id} className="list-row">
                    <div>
                      <strong>{item.title}</strong>
                      <p className="muted">{item.amount}</p>
                    </div>
                    <Tag>{fmtDate(item.deadline)}</Tag>
                  </div>
                ))}
              </div>
              <button className="link-button" onClick={() => setTab('matches')}>
                Compare university matches <ArrowRight size={16} />
              </button>
            </Panel>
          )}
        </div>
      </div>
    </div>
  )
}

function MatchesTab({ token, show, err, openProfessor, openUniversity, startApplication }: any) {
  const [professors, setProfessors] = useState<any[]>([])
  const [universities, setUniversities] = useState<any[]>([])
  const [loading, setLoading] = useState('')

  const load = () => {
    api.getProfessorMatches(token).then(setProfessors).catch(err)
    api.getUniversityMatches(token).then(setUniversities).catch(err)
  }
  useEffect(() => {
    load()
  }, [token])

  const refresh = async (kind: 'professors' | 'universities') => {
    setLoading(kind)
    try {
      const result =
        kind === 'professors'
          ? await api.generateProfessorMatches(token)
          : await api.generateUniversityMatches(token)
      if (kind === 'professors') setProfessors(result)
      else setUniversities(result)
      show(`Refreshed ${kind} matches`)
    } catch (e) {
      err(e)
    } finally {
      setLoading('')
    }
  }

  const save = async (professorId: string) => {
    try {
      await api.saveProfessor(token, { professor_id: professorId })
      show('Professor saved')
    } catch (e) {
      err(e)
    }
  }

  const outreach = async (professorId: string) => {
    try {
      await api.createOutreach(token, { professor_id: professorId, purpose: 'Discuss a PhD position' })
      show('Outreach thread created')
    } catch (e) {
      err(e)
    }
  }

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Matches</h1>
          <p>Scores are computed from your research profile and country preferences.</p>
        </div>
        <Tag>local-v1</Tag>
      </header>

      <div className="split-2">
        <Panel
          title="Professor matches"
          subtitle="Best research fits in the catalog"
          action={
            <button className="secondary-button" onClick={() => refresh('professors')} disabled={loading === 'professors'}>
              <RefreshCw size={16} /> {loading === 'professors' ? 'Refreshing…' : 'Refresh'}
            </button>
          }
        >
          {professors.length === 0 && <Empty>No professor matches yet. Refresh to generate them.</Empty>}
          {professors.map((item: any) => (
            <article key={item.id} className="card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{item.professor?.name}</strong>
                <Tag>{item.status || 'NEW'}</Tag>
              </div>
              <p className="muted">
                {item.professor?.university?.name} • {item.professor?.designation}
              </p>
              <ScoreBar score={item.match_score} />
              <p className="muted">{item.explanation}</p>
              <div className="row">
                <button className="secondary-button" onClick={() => openProfessor(item.professor_id)}>
                  View profile
                </button>
                <button className="secondary-button" onClick={() => save(item.professor_id)}>
                  <Bookmark size={16} /> Save
                </button>
                <button className="primary-button" onClick={() => outreach(item.professor_id)}>
                  <Mail size={16} /> Outreach
                </button>
              </div>
            </article>
          ))}
        </Panel>

        <Panel
          title="University matches"
          subtitle="Catalog universities aligned with your goals"
          action={
            <button className="secondary-button" onClick={() => refresh('universities')} disabled={loading === 'universities'}>
              <RefreshCw size={16} /> {loading === 'universities' ? 'Refreshing…' : 'Refresh'}
            </button>
          }
        >
          {universities.length === 0 && <Empty>No university matches yet. Refresh to generate them.</Empty>}
          {universities.map((item: any) => (
            <article key={item.id} className="card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{item.university?.name}</strong>
                <Tag>{item.university?.country_code}</Tag>
              </div>
              <ScoreBar score={item.match_score} />
              <p className="muted">{item.explanation}</p>
              <div className="row">
                <button className="secondary-button" onClick={() => openUniversity(item.university_id)}>
                  View university
                </button>
                <button className="primary-button" onClick={() => startApplication(item.university_id)}>
                  <Plus size={16} /> Apply
                </button>
              </div>
            </article>
          ))}
        </Panel>
      </div>
    </div>
  )
}

function ApplicationsTab({ token, show, err, seedUniversityId }: any) {
  const [applications, setApplications] = useState<any[]>([])
  const [universities, setUniversities] = useState<any[]>([])
  const [programsByUniversity, setProgramsByUniversity] = useState<Record<string, any[]>>({})
  const [universityId, setUniversityId] = useState('')
  const [programId, setProgramId] = useState('')

  const load = () => api.getApplications(token).then(setApplications).catch(err)

  useEffect(() => {
    load()
    api
      .getUniversities()
      .then(async list => {
        setUniversities(list)
        const pairs = await Promise.all(
          list.map(async (item: any) => [item.id, await api.getPrograms(item.id)] as const),
        )
        setProgramsByUniversity(Object.fromEntries(pairs) as Record<string, any[]>)
      })
      .catch(err)
  }, [token])

  useEffect(() => {
    if (seedUniversityId) setUniversityId(seedUniversityId)
  }, [seedUniversityId])

  const universityName = (id: string) => universities.find((item: any) => item.id === id)?.name || 'University'
  const programName = (id: string) =>
    Object.values(programsByUniversity)
      .flat()
      .find((item: any) => item.id === id)?.name || 'Program'

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await api.createApplication(token, data)
      show('Application created')
      form.reset()
      setProgramId('')
      load()
    } catch (e) {
      err(e)
    }
  }

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Applications</h1>
          <p>Track stages, deadlines, notes, documents, and checklists.</p>
        </div>
        <Tag>{applications.filter((item: any) => !item.archived_at).length} active</Tag>
      </header>

      <Panel title="New application" subtitle="Pick a university and program">
        <form onSubmit={create} className="form-grid">
          <div className="field">
            <label>University</label>
            <select
              name="university_id"
              required
              value={universityId}
              onChange={event => {
                setUniversityId(event.target.value)
                setProgramId('')
              }}
            >
              <option value="">Select a university</option>
              {universities.map((item: any) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Program</label>
            <select name="course_program_id" required value={programId} onChange={event => setProgramId(event.target.value)}>
              <option value="">Select a program</option>
              {(programsByUniversity[universityId] || []).map((item: any) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Application type</label>
            <input name="application_type" placeholder="Direct / portal" />
          </div>
          <div className="field">
            <label>Deadline</label>
            <input name="deadline" type="date" />
          </div>
          <div className="field">
            <label>Initial stage</label>
            <select name="stage" defaultValue="SAVED">
              {APPLICATION_STAGES.map(stage => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button className="primary-button">
              <Plus size={18} /> Create application
            </button>
          </div>
        </form>
      </Panel>

      <div className="stack">
        {applications.length === 0 && <Empty>No applications yet. Create your first target above.</Empty>}
        {applications.map((item: any) => (
          <ApplicationCard
            key={item.id}
            token={token}
            application={item}
            universityName={universityName(item.university_id)}
            programName={programName(item.course_program_id)}
            show={show}
            err={err}
            onChanged={load}
          />
        ))}
      </div>
    </div>
  )
}

function ApplicationCard({ token, application, universityName, programName, show, err, onChanged }: any) {
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState<any[]>([])
  const [documents, setDocuments] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [checklists, setChecklists] = useState<any[]>([])

  const loadDetails = () => {
    Promise.all([
      api.getApplicationNotes(token, application.id),
      api.getApplicationDocuments(token, application.id),
      api.getApplicationHistory(token, application.id),
      api.getApplicationChecklist(token, application.id),
    ])
      .then(([noteList, documentList, historyList, checklistList]) => {
        setNotes(noteList)
        setDocuments(documentList)
        setHistory(historyList)
        setChecklists(checklistList)
      })
      .catch(err)
  }

  useEffect(() => {
    if (open) loadDetails()
  }, [open, application.id])

  const changeStage = async (stage: string) => {
    try {
      await api.updateApplicationStage(token, application.id, { stage })
      show('Stage updated')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const archive = async () => {
    if (!window.confirm('Archive this application?')) return
    try {
      await api.archiveApplication(token, application.id)
      show('Application archived')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const addNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const body = String(new FormData(form).get('body') || '')
    try {
      await api.addApplicationNote(token, application.id, { body })
      form.reset()
      loadDetails()
      show('Note added')
    } catch (e) {
      err(e)
    }
  }

  const removeNote = async (noteId: string) => {
    try {
      await api.deleteApplicationNote(token, application.id, noteId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  const addDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await api.addApplicationDocument(token, application.id, data)
      form.reset()
      loadDetails()
      show('Document added')
    } catch (e) {
      err(e)
    }
  }

  const removeDocument = async (documentId: string) => {
    try {
      await api.deleteApplicationDocument(token, application.id, documentId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  const createChecklist = async () => {
    try {
      await api.createChecklist(token, {
        university_application_id: application.id,
        title: `${programName} checklist`,
        checklist_type: 'APPLICATION',
      })
      loadDetails()
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await api.completeChecklistItem(token, checklistId, itemId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  return (
    <article className="panel" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <strong>
            {programName} — {universityName}
          </strong>
          <p className="muted">
            {fmtDate(application.deadline)} • {application.application_reference || 'No reference'}
          </p>
        </div>
        <div className="row">
          <Tag>{application.stage}</Tag>
          {application.archived_at && <Tag>ARCHIVED</Tag>}
        </div>
      </div>
      <div className="row">
        <select value={application.stage || 'SAVED'} onChange={event => changeStage(event.target.value)}>
          {APPLICATION_STAGES.map(stage => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
        <button className="secondary-button" onClick={() => setOpen(!open)}>
          {open ? 'Hide details' : 'Open details'}
        </button>
        {!application.archived_at && (
          <button className="ghost-button" onClick={archive}>
            <Trash2 size={16} /> Archive
          </button>
        )}
      </div>

      {open && (
        <div className="stack" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
          <div className="split-2">
            <div className="stack">
              <h3>Notes</h3>
              <form onSubmit={addNote} className="row">
                <input name="body" required placeholder="Add a note…" style={{ flex: '1 1 200px' }} />
                <button className="secondary-button">
                  <Plus size={16} /> Add
                </button>
              </form>
              {notes.length === 0 && <p className="muted">No notes yet.</p>}
              {notes.map((note: any) => (
                <div key={note.id} className="list-row">
                  <p className="muted" style={{ margin: 0 }}>
                    {note.body}
                  </p>
                  <button className="ghost-button" onClick={() => removeNote(note.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <div className="stack">
              <h3>Documents</h3>
              <form onSubmit={addDocument} className="row">
                <select name="document_type" defaultValue="TRANSCRIPT">
                  {['TRANSCRIPT', 'CV', 'STATEMENT_OF_PURPOSE', 'RECOMMENDATION', 'TEST_SCORE', 'OTHER'].map(type => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <input name="file_url" required placeholder="https://…" style={{ flex: '1 1 200px' }} />
                <button className="secondary-button">
                  <Plus size={16} /> Add
                </button>
              </form>
              {documents.length === 0 && <p className="muted">No documents yet.</p>}
              {documents.map((document: any) => (
                <div key={document.id} className="list-row">
                  <div>
                    <strong>{document.document_type}</strong>
                    <p className="muted">{document.file_url}</p>
                  </div>
                  <button className="ghost-button" onClick={() => removeDocument(document.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="split-2">
            <div className="stack">
              <h3>Stage history</h3>
              {history.length === 0 && <p className="muted">No history yet.</p>}
              {history.map((entry: any) => (
                <div key={entry.id} className="list-row">
                  <div>
                    <strong>
                      {entry.previous_stage || '—'} → {entry.new_stage}
                    </strong>
                    <p className="muted">{fmtDate(entry.changed_at)}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="stack">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3>Checklist</h3>
                {checklists.length === 0 && (
                  <button className="secondary-button" onClick={createChecklist}>
                    <Plus size={16} /> Create
                  </button>
                )}
              </div>
              {checklists.map((list: any) => (
                <div key={list.id} className="stack">
                  <strong>{list.title}</strong>
                  {(list.items || []).map((item: any) => (
                    <div key={item.id} className="list-row">
                      <span style={{ textDecoration: item.status === 'COMPLETED' ? 'line-through' : 'none' }}>
                        {item.title}
                      </span>
                      {item.status !== 'COMPLETED' && (
                        <button className="link-button" onClick={() => completeItem(list.id, item.id)}>
                          Complete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  )
}

function OutreachTab({ token, show, err }: any) {
  const [threads, setThreads] = useState<any[]>([])
  const [professors, setProfessors] = useState<any[]>([])

  const load = () => api.getOutreach(token).then(setThreads).catch(err)

  useEffect(() => {
    load()
    api.searchProfessors({ limit: 100 }).then(result => setProfessors(result.items)).catch(err)
  }, [token])

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await api.createOutreach(token, data)
      form.reset()
      load()
      show('Outreach thread created')
    } catch (e) {
      err(e)
    }
  }

  const professorName = (id: string) => professors.find((item: any) => item.id === id)?.name || 'Professor'
  const professorUniversity = (id: string) =>
    professors.find((item: any) => item.id === id)?.university?.name || ''

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Professor outreach</h1>
          <p>Plan emails, log replies, and follow up at the right time.</p>
        </div>
        <Tag>{threads.length} threads</Tag>
      </header>

      <Panel title="Start a thread" subtitle="Pick a professor from the catalog">
        <form onSubmit={create} className="form-grid">
          <div className="field">
            <label>Professor</label>
            <select name="professor_id" required defaultValue="">
              <option value="" disabled>
                Select a professor
              </option>
              {professors.map((item: any) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {item.university?.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Purpose</label>
            <input name="purpose" required placeholder="Ask about PhD openings" />
          </div>
          <div className="field">
            <label>Stage</label>
            <select name="stage" defaultValue="RESEARCHING">
              {OUTREACH_STAGES.map(stage => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button className="primary-button">
              <Plus size={18} /> Create thread
            </button>
          </div>
        </form>
      </Panel>

      <div className="stack">
        {threads.length === 0 && <Empty>No outreach yet. Start with one professor.</Empty>}
        {threads.map((thread: any) => (
          <OutreachCard
            key={thread.id}
            token={token}
            thread={thread}
            professorName={professorName(thread.professor_id)}
            professorUniversity={professorUniversity(thread.professor_id)}
            show={show}
            err={err}
            onChanged={load}
          />
        ))}
      </div>
    </div>
  )
}

function OutreachCard({ token, thread, professorName, professorUniversity, show, err, onChanged }: any) {
  const [open, setOpen] = useState(false)
  const [emails, setEmails] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [checklists, setChecklists] = useState<any[]>([])

  const loadDetails = () => {
    Promise.all([
      api.getOutreachEmails(token, thread.id),
      api.getOutreachHistory(token, thread.id),
      api.getOutreachChecklist(token, thread.id),
    ])
      .then(([emailList, historyList, checklistList]) => {
        setEmails(emailList)
        setHistory(historyList)
        setChecklists(checklistList)
      })
      .catch(err)
  }

  useEffect(() => {
    if (open) loadDetails()
  }, [open, thread.id])

  const changeStage = async (stage: string) => {
    try {
      await api.updateOutreachStage(token, thread.id, { stage })
      show('Stage updated')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete this outreach thread?')) return
    try {
      await api.deleteOutreach(token, thread.id)
      show('Outreach deleted')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const addEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await api.addOutreachEmail(token, thread.id, data)
      form.reset()
      loadDetails()
      show('Email logged')
    } catch (e) {
      err(e)
    }
  }

  const removeEmail = async (emailId: string) => {
    try {
      await api.deleteOutreachEmail(token, thread.id, emailId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  const createChecklist = async () => {
    try {
      await api.createChecklist(token, {
        professor_outreach_id: thread.id,
        title: `${professorName} follow-up`,
        checklist_type: 'OUTREACH',
      })
      loadDetails()
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await api.completeChecklistItem(token, checklistId, itemId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  return (
    <article className="panel" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <strong>{professorName}</strong>
          <p className="muted">
            {professorUniversity} • {thread.purpose}
          </p>
        </div>
        <div className="row">
          <Tag>{thread.stage}</Tag>
          <Tag>{thread.response_status}</Tag>
        </div>
      </div>
      <div className="row">
        <select value={thread.stage || 'RESEARCHING'} onChange={event => changeStage(event.target.value)}>
          {OUTREACH_STAGES.map(stage => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
        <button className="secondary-button" onClick={() => setOpen(!open)}>
          {open ? 'Hide emails' : 'Open emails'}
        </button>
        <button className="ghost-button" onClick={remove}>
          <Trash2 size={16} /> Delete
        </button>
      </div>

      {open && (
        <div className="stack" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
          <form onSubmit={addEmail} className="form-grid">
            <div className="field">
              <label>Direction</label>
              <select name="direction" defaultValue="OUTBOUND">
                <option value="OUTBOUND">OUTBOUND</option>
                <option value="INBOUND">INBOUND</option>
              </select>
            </div>
            <div className="field">
              <label>Subject</label>
              <input name="subject" placeholder="Email subject" />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Body / summary</label>
              <textarea name="body" rows={3} placeholder="What was said?" />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="secondary-button">
                <Mail size={16} /> Log email
              </button>
            </div>
          </form>

          {emails.length === 0 && <p className="muted">No emails logged yet.</p>}
          {emails.map((email: any) => (
            <div key={email.id} className="list-row">
              <div>
                <strong>
                  {email.direction}: {email.subject || '(no subject)'}
                </strong>
                <p className="muted">{email.body || email.response_summary}</p>
                <p className="muted">{fmtDate(email.sent_at || email.received_at)}</p>
              </div>
              <button className="ghost-button" onClick={() => removeEmail(email.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          <div className="split-2">
            <div className="stack">
              <h3>Stage history</h3>
              {history.length === 0 && <p className="muted">No history yet.</p>}
              {history.map((entry: any) => (
                <div key={entry.id} className="list-row">
                  <div>
                    <strong>
                      {entry.previous_stage || '—'} → {entry.new_stage}
                    </strong>
                    <p className="muted">{fmtDate(entry.changed_at)}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="stack">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3>Checklist</h3>
                {checklists.length === 0 && (
                  <button className="secondary-button" onClick={createChecklist}>
                    <Plus size={16} /> Create
                  </button>
                )}
              </div>
              {checklists.map((list: any) => (
                <div key={list.id} className="stack">
                  <strong>{list.title}</strong>
                  {(list.items || []).map((item: any) => (
                    <div key={item.id} className="list-row">
                      <span style={{ textDecoration: item.status === 'COMPLETED' ? 'line-through' : 'none' }}>
                        {item.title}
                      </span>
                      {item.status !== 'COMPLETED' && (
                        <button className="link-button" onClick={() => completeItem(list.id, item.id)}>
                          Complete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  )
}

function ChecklistsTab({ token, show, err }: any) {
  const [lists, setLists] = useState<any[]>([])
  const [applications, setApplications] = useState<any[]>([])
  const [threads, setThreads] = useState<any[]>([])

  const load = () => {
    api.getChecklists(token).then(setLists).catch(err)
    api.getApplications(token).then(setApplications).catch(err)
    api.getOutreach(token).then(setThreads).catch(err)
  }

  useEffect(() => {
    load()
  }, [token])

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const raw = payload(form)
    const [kind, id] = String(raw.target || '').split(':')
    const data: any = {
      title: raw.title,
      checklist_type: raw.checklist_type,
    }
    if (kind === 'application') data.university_application_id = id
    if (kind === 'outreach') data.professor_outreach_id = id
    try {
      await api.createChecklist(token, data)
      form.reset()
      load()
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const addItem = async (checklistId: string) => {
    const title = window.prompt('Task title')
    if (!title) return
    try {
      await api.addChecklistItem(token, checklistId, { title })
      load()
      show('Task added')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await api.completeChecklistItem(token, checklistId, itemId)
      load()
    } catch (e) {
      err(e)
    }
  }

  const removeItem = async (checklistId: string, itemId: string) => {
    try {
      await api.deleteChecklistItem(token, checklistId, itemId)
      load()
    } catch (e) {
      err(e)
    }
  }

  const removeList = async (checklistId: string) => {
    if (!window.confirm('Delete this checklist?')) return
    try {
      await api.deleteChecklist(token, checklistId)
      load()
      show('Checklist deleted')
    } catch (e) {
      err(e)
    }
  }

  const changeStatus = async (checklistId: string, status: string) => {
    try {
      await api.updateChecklist(token, checklistId, { status })
      load()
    } catch (e) {
      err(e)
    }
  }

  const targetName = (list: any) => {
    if (list.university_application_id) {
      const app = applications.find((item: any) => item.id === list.university_application_id)
      return app ? `Application ${app.application_reference || app.stage}` : 'Application'
    }
    if (list.professor_outreach_id) {
      const thread = threads.find((item: any) => item.id === list.professor_outreach_id)
      return thread ? `Outreach ${thread.purpose}` : 'Outreach'
    }
    return 'Unlinked'
  }

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Checklists</h1>
          <p>Break each application and outreach thread into next actions.</p>
        </div>
        <Tag>{lists.length} checklists</Tag>
      </header>

      <Panel title="New checklist" subtitle="Link it to an application or outreach thread">
        <form onSubmit={create} className="form-grid">
          <div className="field">
            <label>Title</label>
            <input name="title" required placeholder="PhD application checklist" />
          </div>
          <div className="field">
            <label>Type</label>
            <select name="checklist_type" defaultValue="APPLICATION">
              <option value="APPLICATION">APPLICATION</option>
              <option value="OUTREACH">OUTREACH</option>
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Target</label>
            <select name="target" required defaultValue="">
              <option value="" disabled>
                Select an application or outreach thread
              </option>
              {applications.map((item: any) => (
                <option key={item.id} value={`application:${item.id}`}>
                  Application — {item.stage} ({fmtDate(item.deadline)})
                </option>
              ))}
              {threads.map((item: any) => (
                <option key={item.id} value={`outreach:${item.id}`}>
                  Outreach — {item.purpose}
                </option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button className="primary-button">
              <Plus size={18} /> Create checklist
            </button>
          </div>
        </form>
      </Panel>

      <div className="stack">
        {lists.length === 0 && <Empty>No checklists yet. Create one above.</Empty>}
        {lists.map((list: any) => (
          <article key={list.id} className="panel" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>{list.title}</strong>
                <p className="muted">
                  {list.checklist_type} • {targetName(list)}
                </p>
              </div>
              <div className="row">
                <select value={list.status || 'OPEN'} onChange={event => changeStatus(list.id, event.target.value)}>
                  {['OPEN', 'IN_PROGRESS', 'COMPLETED'].map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                <button className="ghost-button" onClick={() => removeList(list.id)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <div className="row">
              <button className="secondary-button" onClick={() => addItem(list.id)}>
                <Plus size={16} /> Add task
              </button>
            </div>
            {(list.items || []).length === 0 && <p className="muted">No tasks yet.</p>}
            {(list.items || []).map((item: any) => (
              <div key={item.id} className="list-row">
                <div>
                  <strong style={{ textDecoration: item.status === 'COMPLETED' ? 'line-through' : 'none' }}>
                    {item.title}
                  </strong>
                  <p className="muted">{item.due_date ? fmtDate(item.due_date) : 'No due date'}</p>
                </div>
                <div className="row">
                  {item.status !== 'COMPLETED' && (
                    <button className="link-button" onClick={() => completeItem(list.id, item.id)}>
                      Complete
                    </button>
                  )}
                  <button className="ghost-button" onClick={() => removeItem(list.id, item.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </article>
        ))}
      </div>
    </div>
  )
}

function StrategyTab({ token, show, err }: any) {
  const [strategies, setStrategies] = useState<any[]>([])
  const [applications, setApplications] = useState<any[]>([])
  const [threads, setThreads] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const load = () => {
    api.getStrategies(token).then(setStrategies).catch(err)
    api.getApplications(token).then(setApplications).catch(err)
    api.getOutreach(token).then(setThreads).catch(err)
  }

  useEffect(() => {
    load()
  }, [token])

  const generate = async () => {
    setLoading(true)
    try {
      const result = await api.generateStrategies(token)
      setStrategies(result)
      show(`Generated ${result.length} strategies`)
    } catch (e) {
      err(e)
    } finally {
      setLoading(false)
    }
  }

  const act = async (recommendationId: string, status: string) => {
    try {
      await api.updateRecommendation(token, recommendationId, { status })
      load()
      show(`Recommendation ${status.toLowerCase()}`)
    } catch (e) {
      err(e)
    }
  }

  const targetName = (strategy: any) => {
    if (strategy.application_id) {
      const app = applications.find((item: any) => item.id === strategy.application_id)
      return app ? `Application (${app.stage})` : 'Application'
    }
    if (strategy.outreach_id) {
      const thread = threads.find((item: any) => item.id === strategy.outreach_id)
      return thread ? `Outreach — ${thread.purpose}` : 'Outreach'
    }
    return 'Target'
  }

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Application strategy</h1>
          <p>
            Generated locally from your profile, applications, and outreach. This is the seam where a
            hosted AI model can be plugged in later.
          </p>
        </div>
        <button className="primary-button" onClick={generate} disabled={loading}>
          <Sparkles size={18} /> {loading ? 'Generating…' : 'Generate strategy'}
        </button>
      </header>

      {strategies.length === 0 && (
        <Panel title="No strategy yet" subtitle="Add a target first">
          <Empty>
            Create an application or outreach thread, then generate a strategy. The engine produces a
            tailored plan and three concrete recommendations per target.
          </Empty>
        </Panel>
      )}

      {strategies.map((strategy: any) => (
        <Panel
          key={strategy.id}
          title={targetName(strategy)}
          subtitle={`${strategy.target_type} • ${strategy.model_version}`}
          action={<Tag>{fmtDate(strategy.generated_at)}</Tag>}
        >
          <p className="muted">{strategy.strategy}</p>
          <div className="card" style={{ background: 'var(--soft)' }}>
            <strong>Timeline</strong>
            <p className="muted" style={{ margin: 0 }}>
              {strategy.recommended_timeline}
            </p>
          </div>
          <div className="stack">
            {(strategy.recommendations || []).map((item: any) => (
              <div key={item.id} className="list-row">
                <div>
                  <div className="row">
                    <strong>{item.recommendation_type}</strong>
                    <Tag>{item.priority}</Tag>
                    <Tag>{item.status}</Tag>
                  </div>
                  <p className="muted">{item.rationale}</p>
                </div>
                <div className="row">
                  {item.status !== 'ACCEPTED' && (
                    <button className="secondary-button" onClick={() => act(item.id, 'ACCEPTED')}>
                      Accept
                    </button>
                  )}
                  {item.status !== 'DISMISSED' && (
                    <button className="ghost-button" onClick={() => act(item.id, 'DISMISSED')}>
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  )
}

function ProfileTab({ token, show, err }: any) {
  const [academic, setAcademic] = useState<any>({})
  const [research, setResearch] = useState<any>({})
  const [cvs, setCvs] = useState<any[]>([])
  const [preferences, setPreferences] = useState<any[]>([])
  const [completeness, setCompleteness] = useState<any>(null)
  const [degrees, setDegrees] = useState<any[]>([])
  const [scores, setScores] = useState<any[]>([])
  const [experiences, setExperiences] = useState<any[]>([])
  const [publications, setPublications] = useState<any[]>([])

  const load = () => {
    api.getAcademicProfile(token).then(setAcademic).catch(() => {})
    api.getResearchProfile(token).then(setResearch).catch(() => {})
    api.getCVs(token).then(setCvs).catch(() => {})
    api.getPreferences(token).then(setPreferences).catch(() => {})
    api.getCompleteness(token).then(setCompleteness).catch(() => {})
    api.getDegrees(token).then(setDegrees).catch(() => {})
    api.getTestScores(token).then(setScores).catch(() => {})
    api.getExperiences(token).then(setExperiences).catch(() => {})
    api.getPublications(token).then(setPublications).catch(() => {})
  }

  useEffect(() => {
    load()
  }, [token])

  const saveAcademic = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await api.saveAcademicProfile(token, payload(event.currentTarget, ['graduation_year']))
      show('Academic profile saved')
      load()
    } catch (e) {
      err(e)
    }
  }

  const saveResearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await api.saveResearchProfile(token, payload(event.currentTarget))
      show('Research profile saved')
      load()
    } catch (e) {
      err(e)
    }
  }

  const addCv = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await api.addCV(token, payload(form))
      form.reset()
      load()
      show('CV added')
    } catch (e) {
      err(e)
    }
  }

  const addPreference = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await api.addPreference(token, payload(form, ['priority']))
      form.reset()
      load()
      show('Preference added')
    } catch (e) {
      err(e)
    }
  }

  const removePreference = async (id: string) => {
    try {
      await api.deletePreference(token, id)
      load()
    } catch (e) {
      err(e)
    }
  }

  const addDegree = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await api.addDegree(token, payload(form, ['start_year', 'end_year'], ['is_current']))
      form.reset()
      load()
      show('Degree added')
    } catch (e) {
      err(e)
    }
  }

  const addScore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await api.addTestScore(token, payload(form))
      form.reset()
      load()
      show('Test score added')
    } catch (e) {
      err(e)
    }
  }

  const addExperience = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await api.addExperience(token, payload(form, [], ['is_current']))
      form.reset()
      load()
      show('Research experience added')
    } catch (e) {
      err(e)
    }
  }

  const addPublication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await api.addPublication(token, payload(form, ['year']))
      form.reset()
      load()
      show('Publication added')
    } catch (e) {
      err(e)
    }
  }

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>My profile</h1>
          <p>Everything here feeds matching, strategy, and application checklists.</p>
        </div>
        {completeness && <Tag>{completeness.percentage}% complete</Tag>}
      </header>

      {completeness && (
        <div className="panel" style={{ padding: '18px 24px' }}>
          <div className="progress">
            <span style={{ width: `${completeness.percentage}%` }} />
          </div>
          <p className="muted" style={{ margin: '10px 0 0' }}>
            Missing: {(completeness.missing || []).join(', ') || 'nothing — great work'}
          </p>
        </div>
      )}

      <div className="split-2">
        <Panel title="Academic profile" subtitle="Education, GPA, and English test">
          <form onSubmit={saveAcademic} className="form-grid">
            <div className="field">
              <label>Degree level</label>
              <input name="degree_level" defaultValue={academic.degree_level || ''} placeholder="BSc / MSc" />
            </div>
            <div className="field">
              <label>Field of study</label>
              <input name="field_of_study" defaultValue={academic.field_of_study || ''} />
            </div>
            <div className="field">
              <label>Previous university</label>
              <input name="previous_university" defaultValue={academic.previous_university || ''} />
            </div>
            <div className="field">
              <label>GPA</label>
              <input name="gpa" defaultValue={academic.gpa || ''} />
            </div>
            <div className="field">
              <label>Graduation year</label>
              <input name="graduation_year" type="number" defaultValue={academic.graduation_year || ''} />
            </div>
            <div className="field">
              <label>English test</label>
              <input name="english_test_score" defaultValue={academic.english_test_score || ''} />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="primary-button">
                <BookOpen size={18} /> Save academic profile
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Research profile" subtitle="Interests, skills, and goals">
          <form onSubmit={saveResearch} className="form-grid">
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Research interests</label>
              <textarea name="research_interests" rows={3} defaultValue={research.research_interests || ''} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Skills</label>
              <textarea name="skills" rows={2} defaultValue={research.skills || ''} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Research experience</label>
              <textarea name="research_experience" rows={2} defaultValue={research.research_experience || ''} />
            </div>
            <div className="field">
              <label>Preferred degree</label>
              <input name="preferred_degree" defaultValue={research.preferred_degree || ''} placeholder="PhD" />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="primary-button">
                <Sparkles size={18} /> Save research profile
              </button>
            </div>
          </form>
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="Degrees" subtitle="Formal education history">
          <form onSubmit={addDegree} className="form-grid">
            <div className="field">
              <label>Level</label>
              <input name="degree_level" required placeholder="BSc" />
            </div>
            <div className="field">
              <label>Field</label>
              <input name="field_of_study" placeholder="Computer Science" />
            </div>
            <div className="field">
              <label>Institution</label>
              <input name="institution" />
            </div>
            <div className="field">
              <label>Start year</label>
              <input name="start_year" type="number" />
            </div>
            <div className="field">
              <label>End year</label>
              <input name="end_year" type="number" />
            </div>
            <div className="field">
              <label>GPA</label>
              <input name="gpa" />
            </div>
            <label className="row" style={{ gridColumn: '1 / -1' }}>
              <input name="is_current" type="checkbox" /> Currently studying
            </label>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="secondary-button">
                <Plus size={16} /> Add degree
              </button>
            </div>
          </form>
          {degrees.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>
                  {item.degree_level} {item.field_of_study}
                </strong>
                <p className="muted">
                  {item.institution} • {item.start_year || '—'}–{item.is_current ? 'present' : item.end_year || '—'}
                </p>
              </div>
              <button
                className="ghost-button"
                onClick={() =>
                  api.deleteDegree(token, item.id).then(load).catch(err)
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>

        <Panel title="Test scores" subtitle="English and standardised tests">
          <form onSubmit={addScore} className="form-grid">
            <div className="field">
              <label>Test</label>
              <input name="test_type" required placeholder="TOEFL / GRE" />
            </div>
            <div className="field">
              <label>Score</label>
              <input name="score" placeholder="110" />
            </div>
            <div className="field">
              <label>Date</label>
              <input name="test_date" type="date" />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="secondary-button">
                <Plus size={16} /> Add score
              </button>
            </div>
          </form>
          {scores.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>
                  {item.test_type}: {item.score}
                </strong>
                <p className="muted">{fmtDate(item.test_date)}</p>
              </div>
              <button className="ghost-button" onClick={() => api.deleteTestScore(token, item.id).then(load).catch(err)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="Research experience" subtitle="Labs, projects, and internships">
          <form onSubmit={addExperience} className="form-grid">
            <div className="field">
              <label>Title</label>
              <input name="title" required placeholder="Research assistant" />
            </div>
            <div className="field">
              <label>Organisation</label>
              <input name="organization" />
            </div>
            <div className="field">
              <label>Start date</label>
              <input name="start_date" type="date" />
            </div>
            <div className="field">
              <label>End date</label>
              <input name="end_date" type="date" />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Description</label>
              <textarea name="description" rows={2} />
            </div>
            <label className="row" style={{ gridColumn: '1 / -1' }}>
              <input name="is_current" type="checkbox" /> Current role
            </label>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="secondary-button">
                <Plus size={16} /> Add experience
              </button>
            </div>
          </form>
          {experiences.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">
                  {item.organization} • {fmtDate(item.start_date)} – {item.is_current ? 'present' : fmtDate(item.end_date)}
                </p>
              </div>
              <button className="ghost-button" onClick={() => api.deleteExperience(token, item.id).then(load).catch(err)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>

        <Panel title="Publications" subtitle="Papers, preprints, and posters">
          <form onSubmit={addPublication} className="form-grid">
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Title</label>
              <input name="title" required />
            </div>
            <div className="field">
              <label>Venue</label>
              <input name="venue" />
            </div>
            <div className="field">
              <label>Year</label>
              <input name="year" type="number" />
            </div>
            <div className="field">
              <label>Status</label>
              <select name="status" defaultValue="PUBLISHED">
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="PREPRINT">PREPRINT</option>
              </select>
            </div>
            <div className="field">
              <label>URL</label>
              <input name="url" placeholder="https://…" />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="secondary-button">
                <Plus size={16} /> Add publication
              </button>
            </div>
          </form>
          {publications.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">
                  {item.venue} • {item.year} • {item.status}
                </p>
              </div>
              <button className="ghost-button" onClick={() => api.deletePublication(token, item.id).then(load).catch(err)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="CVs" subtitle="Links to your uploaded CV versions">
          <form onSubmit={addCv} className="row">
            <input name="file_url" required placeholder="https://…/cv.pdf" style={{ flex: '1 1 220px' }} />
            <input name="version" placeholder="v3" style={{ width: 90 }} />
            <button className="secondary-button">
              <Plus size={16} /> Add
            </button>
          </form>
          {cvs.length === 0 && <p className="muted">No CVs yet.</p>}
          {cvs.map((item: any) => (
            <div key={item.id} className="list-row">
              <span>{item.file_url}</span>
              <Tag>{item.version || 'CV'}</Tag>
            </div>
          ))}
        </Panel>

        <Panel title="Country preferences" subtitle="Used by the matcher">
          <form onSubmit={addPreference} className="row">
            <input name="country_code" required placeholder="US" style={{ width: 90 }} />
            <input name="priority" type="number" placeholder="Priority" style={{ width: 110 }} />
            <button className="secondary-button">
              <Plus size={16} /> Add
            </button>
          </form>
          {preferences.length === 0 && <p className="muted">No preferences yet.</p>}
          {preferences.map((item: any) => (
            <div key={item.id} className="list-row">
              <span>
                {item.country_code} {item.priority ? `• priority ${item.priority}` : ''}
              </span>
              <button className="ghost-button" onClick={() => removePreference(item.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  )
}

function CountriesTab({ err }: any) {
  const [countries, setCountries] = useState<any[]>([])
  const [selected, setSelected] = useState('')
  const [visas, setVisas] = useState<any[]>([])

  useEffect(() => {
    api.getCountries().then(setCountries).catch(err)
  }, [])

  const loadVisas = async (code: string) => {
    setSelected(code)
    try {
      setVisas(await api.getVisas(code))
    } catch (e) {
      err(e)
    }
  }

  const country = countries.find((item: any) => item.country_code === selected)

  return (
    <div className="stack">
      <header className="section-header">
        <div>
          <h1 style={{ margin: 0 }}>Countries & visas</h1>
          <p>Study destinations, living costs, and entry requirements.</p>
        </div>
      </header>
      <div className="split-2">
        <Panel title="Destinations" subtitle="Select a country">
          {countries.map((item: any) => (
            <button
              key={item.country_code}
              className={`card card-button ${selected === item.country_code ? 'selected' : ''}`}
              onClick={() => loadVisas(item.country_code)}
            >
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>
                  {item.name} ({item.country_code})
                </strong>
                <ArrowRight size={16} />
              </div>
              <p className="muted">{item.study_information}</p>
            </button>
          ))}
        </Panel>
        <Panel title={country ? `${country.name} details` : 'Visa information'} subtitle="Requirements and processing times">
          {country && (
            <div className="card" style={{ background: 'var(--soft)' }}>
              <strong>Living cost</strong>
              <p className="muted" style={{ margin: 0 }}>
                {country.living_cost || 'Not listed'}
              </p>
            </div>
          )}
          {visas.length === 0 && <Empty>Select a country to load visa details.</Empty>}
          {visas.map((item: any) => (
            <div key={item.id} className="card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{item.visa_type}</strong>
                <Tag>{item.processing_time}</Tag>
              </div>
              <p className="muted">{item.requirements}</p>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  )
}
