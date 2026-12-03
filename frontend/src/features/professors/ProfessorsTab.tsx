import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Bookmark, Mail, Search, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { PageHeader, Panel, Empty, Tag, ScoreBar } from '../../components/ui'
import { fmtDate, chips, revealDetail } from '../../lib/format'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import * as api from '../../api/profmat'

export function ProfessorsTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const { professorId } = useParams()
  const navigate = useNavigate()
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
        setSelectedId(current => current || result.items[0]?.id || '')
      })
      .catch(err)
  }, [submitted, country, university])

  useEffect(() => {
    if (professorId) setSelectedId(professorId)
  }, [professorId])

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

  useEffect(() => {
    if (professorId && detail) revealDetail()
  }, [professorId, detail])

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
          setSubmitted(q.trim())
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
            <span>{list.length} shown</span>
          </div>
          <div className="record-list">
            {list.length === 0 && <Empty>No professors match these filters.</Empty>}
            {list.map((item: any) => (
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
