import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { APPLICATION_STAGES, labelFor } from '../../app/constants'
import { paths } from '../../app/navigation'
import { useNoticeStore, useToken } from '../../app/store'
import { PageHeader, Empty, Tag } from '../../components/ui'
import { ApplicationCard } from './ApplicationCard'
import { payload } from '../../lib/form'
import * as api from '../../api/profmat'

export function ApplicationsTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const seedUniversityId = searchParams.get('university') || ''
  const isNew = location.pathname.endsWith('/new')
  const [applications, setApplications] = useState<any[]>([])
  const [universities, setUniversities] = useState<any[]>([])
  const [programsByUniversity, setProgramsByUniversity] = useState<Record<string, any[]>>({})
  const [universityId, setUniversityId] = useState('')
  const [programId, setProgramId] = useState('')
  const [composeOpen, setComposeOpen] = useState(false)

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
    if (isNew || seedUniversityId) {
      if (seedUniversityId) setUniversityId(seedUniversityId)
      setComposeOpen(true)
    }
  }, [isNew, seedUniversityId])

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
      if (isNew) navigate(paths.applications, { replace: true })
    } catch (e) {
      err(e)
    }
  }

  const openCompose = () => {
    setComposeOpen(true)
    window.requestAnimationFrame(() => {
      document.getElementById('new-application')?.scrollIntoView({ block: 'start' })
    })
  }

  const compose = (
    <details
      className="compose"
      id="new-application"
      open={composeOpen}
      onToggle={event => setComposeOpen(event.currentTarget.open)}
    >
      <summary>New application</summary>
      <div className="compose-body">
        <form onSubmit={create} className="form-grid">
          <div className="field">
            <label htmlFor="application-university">University</label>
            <select
              id="application-university"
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
            <label htmlFor="application-program">Program</label>
            <select
              id="application-program"
              name="course_program_id"
              required
              value={programId}
              onChange={event => setProgramId(event.target.value)}
            >
              <option value="">Select a program</option>
              {(programsByUniversity[universityId] || []).map((item: any) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="application-type">Application type</label>
            <input id="application-type" name="application_type" placeholder="Direct / portal" />
          </div>
          <div className="field">
            <label htmlFor="application-deadline">Deadline</label>
            <input id="application-deadline" name="deadline" type="date" />
          </div>
          <div className="field">
            <label htmlFor="application-stage">Initial stage</label>
            <select id="application-stage" name="stage" defaultValue="SAVED">
              {APPLICATION_STAGES.map(stage => (
                <option key={stage} value={stage}>
                  {labelFor(stage)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-actions">
            <button className="primary-button">
              <Plus size={16} aria-hidden="true" /> Create application
            </button>
          </div>
        </form>
      </div>
    </details>
  )

  return (
    <div className="stack">
      <PageHeader
        index="04 / Pipeline"
        title="Applications"
        description="Track stages, deadlines, notes, documents, and checklists. Your live targets come first."
        actions={
          <>
            <Tag>{applications.filter((item: any) => !item.archived_at).length} active</Tag>
            <button className="primary-button" onClick={openCompose}>
              <Plus size={16} aria-hidden="true" /> New application
            </button>
          </>
        }
      />

      <div className="stack">
        {applications.length === 0 && <Empty>No applications yet. Add your first target below.</Empty>}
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

      {compose}
    </div>
  )
}
