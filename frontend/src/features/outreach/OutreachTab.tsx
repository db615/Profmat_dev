import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { OUTREACH_STAGES, labelFor } from '../../app/constants'
import { PageHeader, Empty, Tag } from '../../components/ui'
import { useNoticeStore, useToken } from '../../app/store'
import { OutreachCard } from './OutreachCard'
import { payload } from '../../lib/form'
import * as api from '../../api/profmat'

export function OutreachTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const [threads, setThreads] = useState<any[]>([])
  const [professors, setProfessors] = useState<any[]>([])
  const [composeOpen, setComposeOpen] = useState(false)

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

  const openCompose = () => {
    setComposeOpen(true)
    window.requestAnimationFrame(() => {
      document.getElementById('new-outreach')?.scrollIntoView({ block: 'start' })
    })
  }

  const professorName = (id: string) => professors.find((item: any) => item.id === id)?.name || 'Professor'
  const professorUniversity = (id: string) =>
    professors.find((item: any) => item.id === id)?.university?.name || ''

  return (
    <div className="stack">
      <PageHeader
        index="05 / Pipeline"
        title="Outreach"
        description="Plan emails, log replies, and follow up at the right time. Every thread keeps its own record."
        actions={
          <>
            <Tag>{threads.length} threads</Tag>
            <button className="primary-button" onClick={openCompose}>
              <Plus size={16} aria-hidden="true" /> New thread
            </button>
          </>
        }
      />

      <div className="stack">
        {threads.length === 0 && <Empty>No outreach yet. Start with one professor below.</Empty>}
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

      <details
        className="compose"
        id="new-outreach"
        open={composeOpen}
        onToggle={event => setComposeOpen(event.currentTarget.open)}
      >
        <summary>Start a thread</summary>
        <div className="compose-body">
          <form onSubmit={create} className="form-grid">
            <div className="field">
              <label htmlFor="outreach-professor">Professor</label>
              <select id="outreach-professor" name="professor_id" required defaultValue="">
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
              <label htmlFor="outreach-purpose">Purpose</label>
              <input id="outreach-purpose" name="purpose" required placeholder="Ask about PhD openings" />
            </div>
            <div className="field">
              <label htmlFor="outreach-stage">Stage</label>
              <select id="outreach-stage" name="stage" defaultValue="RESEARCHING">
                {OUTREACH_STAGES.map(stage => (
                  <option key={stage} value={stage}>
                    {labelFor(stage)}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-actions">
              <button className="primary-button">
                <Plus size={16} aria-hidden="true" /> Create thread
              </button>
            </div>
          </form>
        </div>
      </details>
    </div>
  )
}
