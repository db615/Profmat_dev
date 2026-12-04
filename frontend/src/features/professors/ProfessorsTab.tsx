import { useEffect } from 'react'
import type { FormEvent } from 'react'
import { Bookmark, Search, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Empty, Tag } from '../../components/ui'
import { chips } from '../../lib/format'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import { useProfessorStore } from './store'
import { ProfessorRecord } from './ProfessorRecord'

export function ProfessorsTab() {
  const { professorId } = useParams()
  return professorId ? <ProfessorRecord professorId={professorId} /> : <ProfessorIndex />
}

/** The catalogue index: search, filter, and open a faculty record. */
function ProfessorIndex() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const navigate = useNavigate()
  const {
    filters,
    q,
    country,
    university,
    submitted,
    items,
    total,
    saved,
    setQ,
    submitQuery,
    setCountry,
    setUniversity,
    loadFilters,
    fetchList,
    loadSaved,
    unsave: persistUnsave,
  } = useProfessorStore(useShallow(state => ({
    filters: state.filters,
    q: state.q,
    country: state.country,
    university: state.university,
    submitted: state.submitted,
    items: state.items,
    total: state.total,
    saved: state.saved,
    setQ: state.setQ,
    submitQuery: state.submitQuery,
    setCountry: state.setCountry,
    setUniversity: state.setUniversity,
    loadFilters: state.loadFilters,
    fetchList: state.fetchList,
    loadSaved: state.loadSaved,
    unsave: state.unsave,
  })))

  useEffect(() => {
    void loadFilters().catch(() => {})
    void loadSaved(token)
  }, [token, loadFilters, loadSaved])

  useEffect(() => {
    void fetchList().catch(err)
  }, [submitted, country, university, fetchList, err])

  const unsave = async (id: string) => {
    try {
      await persistUnsave(token, id)
      show('Removed from saved professors')
    } catch (failure) {
      err(failure)
    }
  }

  const savedIds = new Set(saved.map((item: any) => item.professor_id))

  return (
    <div className="stack">
      <PageHeader
        index="01 / Catalogue"
        title="Professors"
        description="Search the catalog, read the research fit, and open a faculty record to plan a conversation."
        actions={<Tag>{total} records</Tag>}
      />

      <form
        className="filter-bar"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault()
          submitQuery()
        }}
      >
        <div className="filter-search">
          <Search size={16} aria-hidden="true" />
          <input
            value={q}
            onChange={event => setQ(event.target.value)}
            placeholder="Name, research area, university"
            aria-label="Search professors"
          />
        </div>
        <select value={country} onChange={event => setCountry(event.target.value)} aria-label="Filter by country">
          <option value="">All countries</option>
          {filters.countries?.map((item: any) => (
            <option key={item.country_code} value={item.country_code}>
              {item.name}
            </option>
          ))}
        </select>
        <select value={university} onChange={event => setUniversity(event.target.value)} aria-label="Filter by university">
          <option value="">All universities</option>
          {filters.universities?.map((item: any) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <button className="primary-button">
          <Search size={16} aria-hidden="true" /> Search
        </button>
      </form>

      <div className="index-grid">
        <div className="index-main">
          <div className="list-head">
            <span>Name / research areas</span>
            <span>{items.length} shown</span>
          </div>
          <div className="record-list">
            {items.length === 0 && <Empty>No professors match these filters.</Empty>}
            {items.map((item: any) => (
              <button
                key={item.id}
                className="record"
                onClick={() => navigate(`${paths.professors}/${item.id}`)}
              >
                <span className="record-main">
                  <span className="record-title">{item.name}</span>
                  <span className="record-meta">
                    {item.designation || 'Faculty'} · {item.university?.name}
                  </span>
                  <span className="chips">
                    {chips(item.research_areas).slice(0, 3).map(area => (
                      <span key={area} className="chip">
                        {area}
                      </span>
                    ))}
                  </span>
                </span>
                {savedIds.has(item.id) && (
                  <span className="record-aside" role="img" aria-label="Saved">
                    <Bookmark size={15} aria-hidden="true" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <aside className="index-aside">
          <Panel title="Saved professors" subtitle="Your shortlist">
            {saved.length === 0 && <Empty>Save professors to keep a shortlist.</Empty>}
            {saved.map((item: any) => (
              <div key={item.id} className="list-row">
                <div>
                  <strong>
                    {item.professor?.id ? (
                      <Link className="link" to={`${paths.professors}/${item.professor.id}`}>
                        {item.professor?.name}
                      </Link>
                    ) : (
                      item.professor?.name
                    )}
                  </strong>
                  <p>
                    {item.professor?.university?.name} · {item.note || 'Saved for later'}
                  </p>
                </div>
                <button
                  className="icon-button"
                  onClick={() => unsave(item.id)}
                  aria-label={`Remove ${item.professor?.name} from saved professors`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </Panel>

          <Panel title="How fit is read" subtitle="A short note on the score">
            <p className="muted">
              Fit combines your research profile, preferred countries, and the catalog record. A score is a
              starting point for reading the department, not a verdict on your application.
            </p>
          </Panel>
        </aside>
      </div>
    </div>
  )
}
