import { useEffect } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Bookmark, Mail, Search, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Empty, Tag, ScoreBar } from '../../components/ui'
import { fmtDate, chips, revealDetail } from '../../lib/format'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import * as api from '../../api/profmat'
import { useProfessorStore } from './store'

export function ProfessorsTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const { professorId } = useParams()
  const navigate = useNavigate()
  const {
    filters,
    q,
    country,
    university,
    submitted,
    items,
    total,
    selectedId,
    detail,
    match,
    opportunities,
    related,
    saved,
    setQ,
    submitQuery,
    setCountry,
    setUniversity,
    setSelectedId,
    loadFilters,
    fetchList,
    loadDetail,
    loadSaved,
    save: persistSave,
    unsave: persistUnsave,
  } = useProfessorStore(useShallow(state => ({
    filters: state.filters,
    q: state.q,
    country: state.country,
    university: state.university,
    submitted: state.submitted,
    items: state.items,
    total: state.total,
    selectedId: state.selectedId,
    detail: state.detail,
    match: state.match,
    opportunities: state.opportunities,
    related: state.related,
    saved: state.saved,
    setQ: state.setQ,
    submitQuery: state.submitQuery,
    setCountry: state.setCountry,
    setUniversity: state.setUniversity,
    setSelectedId: state.setSelectedId,
    loadFilters: state.loadFilters,
    fetchList: state.fetchList,
    loadDetail: state.loadDetail,
    loadSaved: state.loadSaved,
    save: state.save,
    unsave: state.unsave,
  })))

  useEffect(() => {
    void loadFilters().catch(() => {})
    void loadSaved(token)
  }, [token, loadFilters, loadSaved])

  useEffect(() => {
    void fetchList().catch(err)
  }, [submitted, country, university, fetchList, err])

  useEffect(() => {
    if (professorId) setSelectedId(professorId)
  }, [professorId, setSelectedId])

  useEffect(() => {
    void loadDetail(selectedId, token).catch(err)
  }, [selectedId, token, loadDetail, err])

  useEffect(() => {
    if (professorId && detail) revealDetail()
  }, [professorId, detail])

  const save = async () => {
    try {
      await persistSave(token, selectedId)
      show('Professor saved')
    } catch (e) {
      err(e)
    }
  }

  const unsave = async (id: string) => {
    try {
      await persistUnsave(token, id)
      show('Removed from saved professors')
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
      <PageHeader
        index="01 / Catalogue"
        title="Professors"
        description="Search the catalog, read the research fit, and start a conversation from one dossier."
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

      <div className="catalogue">
        <div className="catalogue-list">
          <div className="list-head">
            <span>Name / research areas</span>
            <span>{items.length} shown</span>
          </div>
          <div className="record-list">
            {items.length === 0 && <Empty>No professors match these filters.</Empty>}
            {items.map((item: any) => (
              <button
                key={item.id}
                className={`record ${selectedId === item.id ? 'is-selected' : ''}`}
                aria-pressed={selectedId === item.id}
                onClick={() => {
                  setSelectedId(item.id)
                  navigate(`${paths.professors}/${item.id}`)
                  revealDetail()
                }}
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

        <div className="catalogue-detail">
          {!detail && (
            <div className="detail-placeholder">
              <p className="folio">Professor detail</p>
              <h2>Select a record</h2>
              <p>Choose a professor from the index to read research fit, funding, and related faculty.</p>
            </div>
          )}
          {detail && (
            <section className="panel">
              <div className="panel-header">
                <div className="detail-title">
                  <div>
                    <p className="folio">{detail.university?.country_code} / Faculty record</p>
                    <h2>{detail.name}</h2>
                    <p>
                      {detail.designation || 'Faculty'} · {detail.university?.name}
                    </p>
                  </div>
                  {detail.department?.name && <Tag>{detail.department.name}</Tag>}
                </div>
              </div>
              <div className="panel-body">
                <ScoreBar score={match?.match_score} />
                {match?.explanation && <p className="muted">{match.explanation}</p>}
                <div className="chips">
                  {chips(detail.research_areas).map((area: string) => (
                    <span key={area} className="chip">
                      {area}
                    </span>
                  ))}
                </div>
                {detail.email && (
                  <p className="muted" style={{ fontSize: 12.5 }}>
                    {detail.email}
                  </p>
                )}
                <div className="row">
                  <button className="primary-button" onClick={startOutreach}>
                    <Mail size={16} aria-hidden="true" /> Start outreach
                  </button>
                  <button className="secondary-button" onClick={save}>
                    <Bookmark size={16} aria-hidden="true" /> Save
                  </button>
                  {detail.profile_url && (
                    <a className="link-button" href={detail.profile_url} target="_blank" rel="noreferrer">
                      Profile <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  )}
                </div>

                <div className="detail-section">
                  <h3>Funding at this university</h3>
                  {(opportunities.funding || []).length === 0 && <p className="muted">No funding listed.</p>}
                  {(opportunities.funding || []).map((item: any) => (
                    <div key={item.id} className="list-row">
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.amount}</p>
                      </div>
                      <Tag>{fmtDate(item.deadline)}</Tag>
                    </div>
                  ))}
                </div>

                <div className="detail-section">
                  <h3>Related professors</h3>
                  <div className="chips">
                    {related.map((item: any) => (
                      <button
                        key={item.id}
                        className="chip chip-button"
                        onClick={() => {
                          setSelectedId(item.id)
                          navigate(`${paths.professors}/${item.id}`)
                        }}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      <Panel title="Saved professors" subtitle="Your shortlist">
        {saved.length === 0 && <Empty>Save professors to keep a shortlist.</Empty>}
        {saved.map((item: any) => (
          <div key={item.id} className="list-row">
            <div>
              <strong>{item.professor?.name}</strong>
              <p>
                {item.professor?.university?.name} · {item.note || 'Saved for later'}
              </p>
            </div>
            <button className="icon-button" onClick={() => unsave(item.id)} aria-label={`Remove ${item.professor?.name} from saved professors`}>
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        ))}
      </Panel>
    </div>
  )
}
