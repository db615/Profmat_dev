import { useEffect } from 'react'
import type { FormEvent } from 'react'
import { Bookmark, Search, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Empty, Tag } from '../../components/ui'
import { chips, matchKeywords } from '../../lib/format'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import { useMatchesStore } from '../matches/store'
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
  const { professorMatches, loadProfessorMatches } = useMatchesStore(useShallow(state => ({
    professorMatches: state.professors,
    loadProfessorMatches: state.loadProfessors,
  })))

  useEffect(() => {
    void loadFilters().catch(() => {})
    void loadSaved(token)
    void loadProfessorMatches(token).catch(() => {})
  }, [token, loadFilters, loadSaved, loadProfessorMatches])

  useEffect(() => {
    void fetchList().catch(err)
  }, [submitted, country, university, fetchList, err])

  const unsave = async (id: string) => {
    try {
      await persistUnsave(token, id)
      show('Removed from shortlist')
    } catch (failure) {
      err(failure)
    }
  }

  const savedIds = new Set(saved.map((item: any) => item.professor_id))
  const matchFor = (id: string) =>
    professorMatches.find((match: any) => match.professor_id === id)

  return (
    <div className="stack">
      <PageHeader
        index="01 / Faculty index"
        title="Professors"
        description="Search faculty records by name, department, institution, or research area. Open a record to read the appointment, research focus, and the evidence behind the match."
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
            placeholder="Name, department, research area, university"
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

      <p className="data-note">
        Faculty records are compiled from public university directories and academic
        indexes. Verify titles, affiliations, and contact details with the institution.
      </p>

      <div className="index-grid">
        <div className="index-main">
          <div className="list-head">
            <span>Faculty record / institution</span>
            <span>{items.length} shown</span>
          </div>
          <div className="record-list">
            {items.length === 0 && <Empty>No faculty records match these filters.</Empty>}
            {items.map((item: any) => {
              const match = matchFor(item.id)
              const keywords = matchKeywords(match?.explanation)
              const areas = chips(item.research_areas).slice(0, 4)
              return (
                <button
                  key={item.id}
                  className="record"
                  onClick={() => navigate(`${paths.professors}/${item.id}`)}
                >
                  <span className="record-main">
                    <span className="record-title">{item.name}</span>
                    <span className="record-meta">
                      {[
                        item.designation || 'Faculty',
                        item.department?.name,
                        item.university?.name,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {areas.length > 0 && (
                      <span className="focus-tags">
                        {areas.map(area => (
                          <span key={area} className="focus-tag">
                            {area}
                          </span>
                        ))}
                      </span>
                    )}
                    {match && (
                      <span className="why-match">
                        <span className="why-match-label">Why matched</span>
                        <span>{keywords.length > 0 ? keywords.join(', ') : match.explanation}</span>
                      </span>
                    )}
                  </span>
                  <span className="record-aside">
                    {match && (
                      <span className="record-score-block">
                        <span className="record-score">
                          {Math.round((match.match_score || 0) * 100)}%
                        </span>
                        <span>fit</span>
                      </span>
                    )}
                    {savedIds.has(item.id) && (
                      <span role="img" aria-label="Saved">
                        <Bookmark size={15} aria-hidden="true" />
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <aside className="index-aside">
          <Panel title="Shortlist" subtitle="Records you are reading closely">
            {saved.length === 0 && <Empty>Save a professor to keep a shortlist.</Empty>}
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
                  aria-label={`Remove ${item.professor?.name} from shortlist`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </Panel>

          <Panel title="How matching is scored" subtitle="Method and limits">
            <p className="muted">
              Scores compare the research interests and skills extracted from your CV
              with the catalog record, then weight your preferred countries. The score
              orders reading; it is not an admission prediction.
            </p>
          </Panel>
        </aside>
      </div>
    </div>
  )
}
