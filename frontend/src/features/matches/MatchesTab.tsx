import { useEffect } from 'react'
import { Bookmark, Mail, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Empty, Tag } from '../../components/ui'
import { labelFor } from '../../app/constants'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import { useMatchesStore } from './store'
import { useProfessorStore } from '../professors/store'
import { useOutreachStore } from '../outreach/store'

export function MatchesTab() {
  const token = useToken()
  const navigate = useNavigate()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const openProfessor = (id: string) => navigate(`${paths.professors}/${id}`)
  const openUniversity = (id: string) => navigate(`${paths.universities}/${id}`)
  const startApplication = (id: string) =>
    navigate(`${paths.applications}/new?university=${encodeURIComponent(id)}`)
  const {
    professors,
    universities,
    loading,
    load,
    refreshProfessors,
    refreshUniversities,
  } = useMatchesStore(useShallow(state => ({
    professors: state.professors,
    universities: state.universities,
    loading: state.loading,
    load: state.load,
    refreshProfessors: state.refreshProfessors,
    refreshUniversities: state.refreshUniversities,
  })))
  const saveProfessor = useProfessorStore(state => state.save)
  const createOutreach = useOutreachStore(state => state.create)

  useEffect(() => {
    void load(token).catch(err)
  }, [token, load, err])

  const refresh = async (kind: 'professors' | 'universities') => {
    try {
      if (kind === 'professors') await refreshProfessors(token)
      else await refreshUniversities(token)
      show(`Refreshed ${kind} matches`)
    } catch (e) {
      err(e)
    }
  }

  const save = async (professorId: string) => {
    try {
      await saveProfessor(token, professorId)
      show('Professor saved')
    } catch (e) {
      err(e)
    }
  }

  const outreach = async (professorId: string) => {
    try {
      await createOutreach(token, {
        professor_id: professorId,
        purpose: 'Discuss a PhD position',
      })
      show('Outreach thread created')
    } catch (e) {
      err(e)
    }
  }

  const score = (value?: number | null) => Math.round((value || 0) * 100)

  return (
    <div className="stack">
      <PageHeader
        index="03 / Fit"
        title="Matches"
        description="Scores are computed from your research profile and country preferences. Read them as a starting point, then open the record."
        actions={<Tag>local-v1</Tag>}
      />

      <section className="match-section" aria-labelledby="professor-matches">
        <header className="section-head">
          <div>
            <p className="folio">A / Professors</p>
            <h2 id="professor-matches">Professor matches</h2>
            <p>Best research fits in the catalog.</p>
          </div>
          <button className="secondary-button" onClick={() => refresh('professors')} disabled={loading === 'professors'}>
            <RefreshCw size={15} aria-hidden="true" /> {loading === 'professors' ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>
        <div className="match-list">
          {professors.length === 0 && <Empty>No professor matches yet. Refresh to generate them.</Empty>}
          {professors.map((item: any) => (
            <article key={item.id} className="match-row">
              <div className="match-score" role="img" aria-label={`Fit ${score(item.match_score)} percent`}>
                <strong>{score(item.match_score)}</strong>
                <span>fit</span>
              </div>
              <div className="match-body">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h3>{item.professor?.name}</h3>
                  <Tag>{item.status ? labelFor(item.status) : 'New'}</Tag>
                </div>
                <p className="match-meta">
                  {item.professor?.university?.name} · {item.professor?.designation}
                </p>
                <p className="match-note">{item.explanation}</p>
                <div className="row">
                  <button className="link-button" onClick={() => openProfessor(item.professor_id)}>
                    View profile
                  </button>
                  <button className="ghost-button" onClick={() => save(item.professor_id)}>
                    <Bookmark size={14} aria-hidden="true" /> Save
                  </button>
                  <button className="secondary-button" onClick={() => outreach(item.professor_id)}>
                    <Mail size={14} aria-hidden="true" /> Outreach
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="match-section" aria-labelledby="university-matches">
        <header className="section-head">
          <div>
            <p className="folio">B / Universities</p>
            <h2 id="university-matches">University matches</h2>
            <p>Catalog institutions aligned with your goals.</p>
          </div>
          <button className="secondary-button" onClick={() => refresh('universities')} disabled={loading === 'universities'}>
            <RefreshCw size={15} aria-hidden="true" /> {loading === 'universities' ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>
        <div className="match-list">
          {universities.length === 0 && <Empty>No university matches yet. Refresh to generate them.</Empty>}
          {universities.map((item: any) => (
            <article key={item.id} className="match-row">
              <div className="match-score" role="img" aria-label={`Fit ${score(item.match_score)} percent`}>
                <strong>{score(item.match_score)}</strong>
                <span>fit</span>
              </div>
              <div className="match-body">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h3>{item.university?.name}</h3>
                  <Tag>{item.university?.country_code}</Tag>
                </div>
                <p className="match-note">{item.explanation}</p>
                <div className="row">
                  <button className="link-button" onClick={() => openUniversity(item.university_id)}>
                    View university
                  </button>
                  <button className="secondary-button" onClick={() => startApplication(item.university_id)}>
                    Start application
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
