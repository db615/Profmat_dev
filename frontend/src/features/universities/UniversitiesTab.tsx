import { useEffect } from 'react'
import { ArrowRight, Info, Plus } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Empty, Tag, ScoreBar } from '../../components/ui'
import { chips, fmtDate, matchKeywords, revealDetail } from '../../lib/format'
import { paths } from '../../app/navigation'
import type { Tab } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import { useCatalogStore } from '../catalog/store'
import { useMatchesStore } from '../matches/store'

export function UniversitiesTab() {
  const token = useToken()
  const err = useNoticeStore(state => state.fail)
  const { universityId } = useParams()
  const navigate = useNavigate()
  const openProfessor = (id: string) => navigate(`${paths.professors}/${id}`)
  const startApplication = (id: string) =>
    navigate(`${paths.applications}/new?university=${encodeURIComponent(id)}`)
  const setTab = (tab: Tab) => navigate(paths[tab])
  const {
    countries,
    country,
    universities,
    selectedUniversityId,
    university,
    programs,
    professors,
    funding,
    setCountry,
    setSelectedUniversityId,
    loadCountries,
    loadUniversities,
    loadUniversityDetail,
  } = useCatalogStore(useShallow(state => ({
    countries: state.countries,
    country: state.country,
    universities: state.universities,
    selectedUniversityId: state.selectedUniversityId,
    university: state.university,
    programs: state.programs,
    professors: state.professors,
    funding: state.funding,
    setCountry: state.setCountry,
    setSelectedUniversityId: state.setSelectedUniversityId,
    loadCountries: state.loadCountries,
    loadUniversities: state.loadUniversities,
    loadUniversityDetail: state.loadUniversityDetail,
  })))
  const { universityMatches, loadMatches } = useMatchesStore(useShallow(state => ({
    universityMatches: state.universities,
    loadMatches: state.loadUniversities,
  })))

  useEffect(() => {
    void loadCountries().catch(err)
    void loadMatches(token).catch(() => {})
  }, [token, loadCountries, loadMatches, err])

  useEffect(() => {
    void loadUniversities().catch(err)
  }, [country, loadUniversities, err])

  useEffect(() => {
    if (universityId) setSelectedUniversityId(universityId)
  }, [universityId, setSelectedUniversityId])

  // Keep the dossier pane populated: select the first record on load, and fall back to
  // the first visible record when a country filter removes the current selection.
  useEffect(() => {
    if (universityId || universities.length === 0) return
    if (!universities.some((item: any) => item.id === selectedUniversityId)) {
      setSelectedUniversityId(universities[0].id)
    }
  }, [universityId, universities, selectedUniversityId, setSelectedUniversityId])

  useEffect(() => {
    void loadUniversityDetail(selectedUniversityId).catch(err)
  }, [selectedUniversityId, loadUniversityDetail, err])

  useEffect(() => {
    if (universityId && university) revealDetail()
  }, [universityId, university])

  const countryName = (code?: string) =>
    countries.find((item: any) => item.country_code === code)?.name || code || 'Country not listed'
  const matchFor = (id: string) =>
    universityMatches.find((item: any) => item.university_id === id)
  const match = matchFor(selectedUniversityId)
  const matchEvidence = match ? matchKeywords(match.explanation) : []

  // Research focus is derived from what the record actually contains: faculty areas and
  // programme fields. Nothing is invented when the record is empty.
  const focus = Array.from(
    new Set([
      ...professors.flatMap((item: any) => chips(item.research_areas)),
      ...programs.map((item: any) => item.field_of_study).filter(Boolean),
    ]),
  ).slice(0, 8)

  return (
    <div className="stack">
      <PageHeader
        index="02 / Institutional index"
        title="Universities"
        description="Read institutional records by country: programmes, faculty, funding, and the evidence behind each match."
        actions={
          <>
            <Tag>{universities.length} records</Tag>
            <select className="select-compact" value={country} onChange={event => {
              setCountry(event.target.value)
              if (universityId) navigate(paths.universities)
            }} aria-label="Filter by country">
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

      <p className="data-note">
        <Info size={13} aria-hidden="true" />
        Institutional records are compiled from public university directories and academic
        indexes. Confirm programmes, deadlines, and funding with the institution.
      </p>

      <div className="catalogue">
        <div className="catalogue-list">
          <div className="list-head">
            <span>Institution / country</span>
            <span>{universities.length} shown</span>
          </div>
          <div className="record-list">
            {universities.length === 0 && <Empty>No institutions match this country filter.</Empty>}
            {universities.map((item: any) => {
              const itemMatch = matchFor(item.id)
              const keywords = matchKeywords(itemMatch?.explanation)
              return (
                <button
                  key={item.id}
                  className={`record ${selectedUniversityId === item.id ? 'is-selected' : ''}`}
                  aria-pressed={selectedUniversityId === item.id}
                  onClick={() => {
                    setSelectedUniversityId(item.id)
                    navigate(`${paths.universities}/${item.id}`)
                    revealDetail()
                  }}
                >
                  <span className="record-main">
                    <span className="record-title">{item.name}</span>
                    <span className="record-meta">
                      {countryName(item.country_code)} · {item.ranking || 'Ranking not listed'}
                    </span>
                    {item.description && <span className="record-meta">{item.description}</span>}
                    {itemMatch && (
                      <span className="why-match">
                        <span className="why-match-label">Why matched</span>
                        <span>{keywords.length > 0 ? keywords.join(', ') : itemMatch.explanation}</span>
                      </span>
                    )}
                  </span>
                  <span className="record-aside">
                    {itemMatch && (
                      <span className="record-score-block">
                        <span className="record-score">
                          {Math.round((itemMatch.match_score || 0) * 100)}%
                        </span>
                        <span>fit</span>
                      </span>
                    )}
                    <Tag>{item.country_code}</Tag>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="catalogue-detail">
          {!university && (
            <div className="detail-placeholder">
              <p className="folio">Institutional record</p>
              <h2>Select an institution</h2>
              <p>Choose a university to read its programmes, faculty, funding, and match evidence.</p>
            </div>
          )}
          {university && (
            <section className="panel">
              <div className="panel-header">
                <div className="detail-title">
                  <div>
                    <p className="folio">{university.country_code || 'Country'} / Institutional record</p>
                    <h2>{university.name}</h2>
                    <p>{university.ranking || 'Ranking not listed'}</p>
                  </div>
                  <button className="primary-button" onClick={() => startApplication(university.id)}>
                    <Plus size={16} aria-hidden="true" /> Start application
                  </button>
                </div>
              </div>
              <div className="panel-body">
                {match ? (
                  <>
                    <ScoreBar score={match.match_score} label="Match score" />
                    {matchEvidence.length > 0 && (
                      <div className="focus-tags">
                        {matchEvidence.map((keyword: string) => (
                          <span key={keyword} className="focus-tag">
                            {keyword}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="muted">{match.explanation}</p>
                  </>
                ) : (
                  <p className="muted">
                    No match has been computed for this university yet. Recompute matches to
                    see fit and keyword overlap.
                  </p>
                )}
                <p className="muted">{university.description || 'No institutional description listed.'}</p>

                <div className="detail-section">
                  <h3>Research focus in this record</h3>
                  {focus.length === 0 && (
                    <p className="muted">No research areas are listed for this institution yet.</p>
                  )}
                  {focus.length > 0 && (
                    <div className="focus-tags">
                      {focus.map((area: string) => (
                        <span key={area} className="focus-tag">
                          {area}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="detail-section">
                  <h3>Programmes</h3>
                  {programs.length === 0 && <p className="muted">No programmes listed.</p>}
                  {programs.map((item: any) => (
                    <div key={item.id} className="list-row">
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.field_of_study || item.degree_level || 'Field not listed'}</p>
                      </div>
                      <Tag>{fmtDate(item.application_deadline)}</Tag>
                    </div>
                  ))}
                </div>

                <div className="detail-section">
                  <h3>Faculty</h3>
                  {professors.length === 0 && <p className="muted">No faculty records listed.</p>}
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

      <Panel title="How matching is scored" subtitle="Method and limits">
        <p className="muted">
          Scores compare the research interests and skills extracted from your CV with the
          institutional record, then weight your preferred countries. The score orders reading;
          it is not an admission prediction.
        </p>
      </Panel>
    </div>
  )
}
