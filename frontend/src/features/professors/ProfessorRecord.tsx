import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Bookmark, Mail } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, ScoreBar, Tag } from '../../components/ui'
import { fmtDate, matchKeywords } from '../../lib/format'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import * as api from '../../api/profmat'
import { useProfessorStore } from './store'

/** A full faculty record: contact, department, university, research, and fit. */
export function ProfessorRecord({ professorId }: { professorId: string }) {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const {
    filters,
    detail,
    match,
    interests,
    publications,
    opportunities,
    related,
    detailStatus,
    detailError,
    saved,
    loadFilters,
    loadDetail,
    loadSaved,
    save: persistSave,
    unsave: persistUnsave,
  } = useProfessorStore(useShallow(state => ({
    filters: state.filters,
    detail: state.detail,
    match: state.match,
    interests: state.interests,
    publications: state.publications,
    opportunities: state.opportunities,
    related: state.related,
    detailStatus: state.detailStatus,
    detailError: state.detailError,
    saved: state.saved,
    loadFilters: state.loadFilters,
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
    void loadDetail(professorId, token).catch(err)
  }, [professorId, token, loadDetail, err])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [professorId])

  useEffect(() => {
    if (!detail?.name) return
    document.title = `${detail.name} · Professors · PROFMAT`
    return () => {
      document.title = 'Professors · PROFMAT'
    }
  }, [detail?.name])

  const savedRecord = saved.find((item: any) => item.professor_id === professorId)

  const toggleSave = async () => {
    setSaving(true)
    try {
      if (savedRecord) {
        await persistUnsave(token, savedRecord.id)
        show('Removed from shortlist')
      } else {
        await persistSave(token, professorId)
        show('Added to shortlist')
      }
    } catch (failure) {
      err(failure)
    } finally {
      setSaving(false)
    }
  }

  const startOutreach = async () => {
    const focus =
      (typeof interests[0] === 'string' ? interests[0] : interests[0]?.name) ||
      detail?.research_areas ||
      'your group'
    try {
      await api.createOutreach(token, {
        professor_id: professorId,
        purpose: `Discuss a research position in ${focus}`,
      })
      show('Inquiry thread created')
      navigate(paths.outreach)
    } catch (failure) {
      err(failure)
    }
  }

  if (!detail && detailStatus === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to={paths.professors}>
          <ArrowLeft size={14} aria-hidden="true" /> All professors
        </Link>
        <Panel title="This record could not be loaded">
          <p className="muted">{detailError || 'The professor may have been removed from the catalogue.'}</p>
          <div className="row">
            <Link className="secondary-button" to={paths.professors}>
              Return to the catalogue
            </Link>
          </div>
        </Panel>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="stack">
        <Link className="back-link" to={paths.professors}>
          <ArrowLeft size={14} aria-hidden="true" /> All professors
        </Link>
        <Panel title="Loading record">
          <p className="muted">Reading the faculty record.</p>
        </Panel>
      </div>
    )
  }

  const university = detail.university
  const country = filters.countries.find(
    (item: any) => item.country_code === university?.country_code,
  )
  const countryName = country?.name || university?.country_code || 'Not listed'
  const interestsList = interests
    .map((item: any) => (typeof item === 'string' ? item : item?.name))
    .filter(Boolean)
  const funding = opportunities.funding || []
  const programs = opportunities.programs || []
  const roles = [detail.designation || 'Faculty', detail.department?.name, university?.name]
    .filter(Boolean)
    .join(' · ')
  const matchEvidence = match ? matchKeywords(match.explanation) : []

  return (
    <div className="stack">
      <Link className="back-link" to={paths.professors}>
        <ArrowLeft size={14} aria-hidden="true" /> All professors
      </Link>

      <PageHeader
        index={`Professors / ${university?.country_code || 'Faculty'} / Record`}
        title={detail.name}
        description={roles}
        actions={
          <>
            <button className="primary-button" onClick={startOutreach}>
              <Mail size={16} aria-hidden="true" /> Draft inquiry
            </button>
            <button
              className="secondary-button"
              onClick={toggleSave}
              disabled={saving}
              aria-pressed={Boolean(savedRecord)}
            >
              <Bookmark size={16} aria-hidden="true" /> {savedRecord ? 'Shortlisted' : 'Shortlist'}
            </button>
            {detail.profile_url && (
              <a
                className="link-button"
                href={detail.profile_url}
                target="_blank"
                rel="noreferrer"
              >
                Faculty page <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            )}
          </>
        }
      />

      <article className="record-sheet">
        {match ? (
          <div className="record-fit">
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
            {match.explanation && <p className="muted">{match.explanation}</p>}
          </div>
        ) : (
          <div className="record-fit">
            <p className="muted">
              No match has been computed for this record yet. Recompute matches to see fit
              and keyword overlap.
            </p>
          </div>
        )}

        <div className="record-body">
          <div className="record-column">
            <section className="record-block">
              <h2>Research interests</h2>
              {interestsList.length === 0 && <p className="muted">No research interests listed.</p>}
              {interestsList.length > 0 && (
                <div className="focus-tags">
                  {interestsList.map((area: string) => (
                    <span key={area} className="focus-tag">
                      {area}
                    </span>
                  ))}
                </div>
              )}
              <h3 className="record-subhead">Publications</h3>
              {publications.length === 0 && <p className="muted">No publications recorded.</p>}
              {publications.map((publication: any, index: number) => (
                <div key={`${publication.title}-${index}`} className="publication">
                  <strong>{publication.title}</strong>
                  <p className="muted">
                    {[publication.venue, publication.year].filter(Boolean).join(' · ') ||
                      'Venue not listed'}
                  </p>
                  {publication.url && (
                    <a className="link-button" href={publication.url} target="_blank" rel="noreferrer">
                      Read the paper <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              ))}
            </section>

            <section className="record-block">
              <h2>Funding at {university?.name || 'this university'}</h2>
              {funding.length === 0 && <p className="muted">No funding listed.</p>}
              {funding.map((item: any) => (
                <div key={item.id} className="list-row">
                  <div>
                    <strong>{item.title}</strong>
                    <p>{[item.funding_type, item.amount].filter(Boolean).join(' · ')}</p>
                  </div>
                  <Tag>{fmtDate(item.deadline)}</Tag>
                </div>
              ))}
            </section>

            <section className="record-block">
              <h2>Programs at {university?.name || 'this university'}</h2>
              {programs.length === 0 && <p className="muted">No programs listed.</p>}
              {programs.map((item: any) => (
                <div key={item.id} className="list-row">
                  <div>
                    <strong>{item.name}</strong>
                    <p>{[item.degree_level, item.field_of_study].filter(Boolean).join(' · ')}</p>
                  </div>
                  <Tag>{fmtDate(item.application_deadline)}</Tag>
                </div>
              ))}
            </section>
          </div>

          <aside className="record-column record-column-aside">
            <section className="record-block">
              <h2>Contact</h2>
              <dl className="fact-list">
                {detail.email && (
                  <>
                    <dt>Email</dt>
                    <dd>
                      <a className="link" href={`mailto:${detail.email}`}>
                        {detail.email}
                      </a>
                    </dd>
                  </>
                )}
                {detail.phone && (
                  <>
                    <dt>Phone</dt>
                    <dd>
                      <a className="link" href={`tel:${String(detail.phone).replace(/\s+/g, '')}`}>
                        {detail.phone}
                      </a>
                    </dd>
                  </>
                )}
                <dt>Department</dt>
                <dd>{detail.department?.name || 'Not listed'}</dd>
                <dt>University</dt>
                <dd>
                  {university && (
                    <Link className="link" to={`${paths.universities}/${university.id}`}>
                      {university.name}
                    </Link>
                  )}
                </dd>
                {detail.profile_url && (
                  <>
                    <dt>Faculty page</dt>
                    <dd>
                      <a className="link" href={detail.profile_url} target="_blank" rel="noreferrer">
                        Open profile <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    </dd>
                  </>
                )}
              </dl>
            </section>

            <section className="record-block">
              <h2>University</h2>
              <p className="record-institution">
                {university && (
                  <Link className="link" to={`${paths.universities}/${university.id}`}>
                    {university.name}
                  </Link>
                )}
              </p>
              <dl className="fact-list">
                <dt>Country</dt>
                <dd>{countryName}</dd>
                <dt>Ranking</dt>
                <dd>{university?.ranking || 'Not listed'}</dd>
                {university?.website && (
                  <>
                    <dt>Website</dt>
                    <dd>
                      <a className="link" href={university.website} target="_blank" rel="noreferrer">
                        Visit website <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    </dd>
                  </>
                )}
              </dl>
              {university?.description && <p className="muted record-note">{university.description}</p>}
            </section>

            <section className="record-block">
              <h2>Related faculty</h2>
              {related.length === 0 && <p className="muted">No related faculty listed.</p>}
              <div className="chips">
                {related.map((item: any) => (
                  <button
                    key={item.id}
                    className="chip chip-button"
                    onClick={() => navigate(`${paths.professors}/${item.id}`)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </article>
    </div>
  )
}
