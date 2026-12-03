import { useEffect, useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { PageHeader, Panel, Empty, Tag, ScoreBar } from '../../components/ui'
import { fmtDate, revealDetail } from '../../lib/format'
import { paths } from '../../app/navigation'
import type { Tab } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import * as api from '../../api/profmat'

export function UniversitiesTab() {
  const token = useToken()
  const err = useNoticeStore(state => state.fail)
  const { universityId } = useParams()
  const navigate = useNavigate()
  const openProfessor = (id: string) => navigate(`${paths.professors}/${id}`)
  const startApplication = (id: string) =>
    navigate(`${paths.applications}/new?university=${encodeURIComponent(id)}`)
  const setTab = (tab: Tab) => navigate(paths[tab])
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
    api
      .getUniversities({ country_code: country })
      .then(list => {
        setUniversities(list)
        setSelectedId(current => current || list[0]?.id || '')
      })
      .catch(err)
  }, [country])

  useEffect(() => {
    if (universityId) setSelectedId(universityId)
  }, [universityId])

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

  useEffect(() => {
    if (universityId && detail) revealDetail()
  }, [universityId, detail])

  const match = matches.find((item: any) => item.university_id === selectedId)

  return (
    <div className="stack">
      <PageHeader
        index="02 / Catalogue"
        title="Universities"
        description="Explore programs, supervisors, funding, and how each department fits your research profile."
        actions={
          <>
            <Tag>{universities.length} records</Tag>
            <select className="select-compact" value={country} onChange={event => setCountry(event.target.value)} aria-label="Filter by country">
              <option value="">All countries</option>
              {countries.map((item: any) => (
                <option key={item.country_code} value={item.country_code}>
                  {item.name}
                </option>
              ))}
            </select>
          </>
        }
      />

      <div className="catalogue">
        <div className="catalogue-list">
          <div className="list-head">
            <span>Institution / country</span>
            <span>{universities.length} shown</span>
          </div>
          <div className="record-list">
            {universities.length === 0 && <Empty>No universities match this country.</Empty>}
            {universities.map((item: any) => (
              <button
                key={item.id}
                className={`record ${selectedId === item.id ? 'is-selected' : ''}`}
                aria-pressed={selectedId === item.id}
                onClick={() => {
                  setSelectedId(item.id)
                  navigate(`${paths.universities}/${item.id}`)
                  revealDetail()
                }}
              >
                <span className="record-main">
                  <span className="record-title">{item.name}</span>
                  <span className="record-meta">
                    {item.country_code} · {item.ranking || 'Ranking not listed'}
                  </span>
                  <span className="record-meta">{item.description}</span>
                </span>
                <span className="record-aside">
                  <Tag>{item.country_code}</Tag>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="catalogue-detail">
          {!detail && (
            <div className="detail-placeholder">
              <p className="folio">University detail</p>
              <h2>Select an institution</h2>
              <p>Choose a university to read its programs, faculty, funding, and match score.</p>
            </div>
          )}
          {detail && (
            <section className="panel">
              <div className="panel-header">
                <div className="detail-title">
                  <div>
                    <p className="folio">{detail.country_code} / Institution record</p>
                    <h2>{detail.name}</h2>
                    <p>{detail.ranking || 'Ranking not listed'}</p>
                  </div>
                  <button className="primary-button" onClick={() => startApplication(detail.id)}>
                    <Plus size={16} aria-hidden="true" /> Apply
                  </button>
                </div>
              </div>
              <div className="panel-body">
                {match && (
                  <>
                    <ScoreBar score={match.match_score} />
                    <p className="muted">{match.explanation}</p>
                  </>
                )}
                <p className="muted">{detail.description}</p>

                <div className="detail-section">
                  <h3>Programs</h3>
                  {programs.length === 0 && <p className="muted">No programs listed.</p>}
                  {programs.map((item: any) => (
                    <div key={item.id} className="list-row">
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.field_of_study || item.degree_level}</p>
                      </div>
                      <Tag>{fmtDate(item.application_deadline)}</Tag>
                    </div>
                  ))}
                </div>

                <div className="detail-section">
                  <h3>Professors</h3>
                  {professors.length === 0 && <p className="muted">No professors listed.</p>}
                  <div className="chips">
                    {professors.map((item: any) => (
                      <button key={item.id} className="chip chip-button" onClick={() => openProfessor(item.id)}>
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="detail-section">
                  <h3>Funding</h3>
                  {funding.length === 0 && <p className="muted">No funding listed.</p>}
                  {funding.map((item: any) => (
                    <div key={item.id} className="list-row">
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.amount}</p>
                      </div>
                      <Tag>{fmtDate(item.deadline)}</Tag>
                    </div>
                  ))}
                </div>

                <button className="link-button" onClick={() => setTab('matches')}>
                  Compare university matches <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <Panel title="How matches are read" subtitle="A short note on the score">
        <p className="muted">
          Fit combines your research profile, preferred countries, and the catalog record. A score is a starting
          point for reading the department, not a verdict on your application.
        </p>
      </Panel>
    </div>
  )
}
