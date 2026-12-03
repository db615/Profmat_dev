import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Mail, Trash2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { OUTREACH_STAGES, labelFor } from '../../app/constants'
import { Tag } from '../../components/ui'
import { payload } from '../../lib/form'
import { fmtDate } from '../../lib/format'
import { useOutreachStore } from './store'
import { useConfirm } from '../../components/feedback/confirmContext'

export function OutreachCard({ token, thread, professorName, professorUniversity, show, err }: any) {
  const confirm = useConfirm()
  const [open, setOpen] = useState(false)
  const details = useOutreachStore(state => state.details[thread.id])
  const emails = details?.emails ?? []
  const history = details?.history ?? []
  const checklists = details?.checklists ?? []
  const {
    loadDetails,
    updateStage: persistStage,
    remove: removeThread,
    addEmail: persistEmail,
    removeEmail: discardEmail,
    createChecklist: persistChecklist,
    completeItem: persistComplete,
  } = useOutreachStore(useShallow(state => ({
    loadDetails: state.loadDetails,
    updateStage: state.updateStage,
    remove: state.remove,
    addEmail: state.addEmail,
    removeEmail: state.removeEmail,
    createChecklist: state.createChecklist,
    completeItem: state.completeItem,
  })))

  useEffect(() => {
    if (open) void loadDetails(token, thread.id).catch(err)
  }, [open, thread.id, token, loadDetails, err])

  const changeStage = async (stage: string) => {
    try {
      await persistStage(token, thread.id, stage)
      show('Stage updated')
    } catch (e) {
      err(e)
    }
  }

  const remove = async () => {
    const accepted = await confirm({
      title: 'Delete this outreach thread?',
      message: 'The emails, history, and checklist for this thread will be removed.',
      confirmLabel: 'Delete thread',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await removeThread(token, thread.id)
      show('Outreach deleted')
    } catch (e) {
      err(e)
    }
  }

  const addEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await persistEmail(token, thread.id, data)
      form.reset()
      show('Email logged')
    } catch (e) {
      err(e)
    }
  }

  const removeEmail = async (emailId: string) => {
    try {
      await discardEmail(token, thread.id, emailId)
    } catch (e) {
      err(e)
    }
  }

  const createChecklist = async () => {
    try {
      await persistChecklist(token, thread.id, `${professorName} follow-up`)
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await persistComplete(token, thread.id, checklistId, itemId)
    } catch (e) {
      err(e)
    }
  }

  return (
    <article className="dossier">
      <header className="dossier-head">
        <div className="dossier-title">
          <p className="folio">Outreach / {labelFor(thread.stage)}</p>
          <h3>{professorName}</h3>
          <p className="dossier-meta">
            {professorUniversity} · {thread.purpose}
          </p>
        </div>
        <div className="row">
          <Tag tone="accent">{labelFor(thread.stage)}</Tag>
          {thread.response_status && <Tag>{labelFor(thread.response_status)}</Tag>}
        </div>
      </header>

      <div className="dossier-controls">
        <select
          value={thread.stage || 'RESEARCHING'}
          onChange={event => changeStage(event.target.value)}
          aria-label={`Stage for ${professorName}`}
        >
          {OUTREACH_STAGES.map(stage => (
            <option key={stage} value={stage}>
              {labelFor(stage)}
            </option>
          ))}
        </select>
        <button className="secondary-button" onClick={() => setOpen(!open)}>
          {open ? 'Hide emails' : 'Open emails'}
        </button>
        <button className="ghost-button" onClick={remove}>
          <Trash2 size={14} aria-hidden="true" /> Delete
        </button>
      </div>

      {open && (
        <div className="dossier-body">
          <section className="dossier-section">
            <h4>Log an email</h4>
            <form onSubmit={addEmail} className="form-grid">
              <div className="field">
                <label htmlFor={`direction-${thread.id}`}>Direction</label>
                <select id={`direction-${thread.id}`} name="direction" defaultValue="OUTBOUND">
                  <option value="OUTBOUND">Outbound</option>
                  <option value="INBOUND">Inbound</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor={`subject-${thread.id}`}>Subject</label>
                <input id={`subject-${thread.id}`} name="subject" placeholder="Email subject" />
              </div>
              <div className="field field-full">
                <label htmlFor={`body-${thread.id}`}>Body or summary</label>
                <textarea id={`body-${thread.id}`} name="body" rows={3} placeholder="What was said?" />
              </div>
              <div className="form-actions">
                <button className="secondary-button">
                  <Mail size={14} aria-hidden="true" /> Log email
                </button>
              </div>
            </form>
          </section>

          <section className="dossier-section">
            <h4>Email record</h4>
            {emails.length === 0 && <p className="muted">No emails logged yet.</p>}
            {emails.map((email: any) => (
              <div key={email.id} className="list-row">
                <div>
                  <strong>
                    {labelFor(email.direction)}: {email.subject || '(no subject)'}
                  </strong>
                  <p>{email.body || email.response_summary}</p>
                  <p>{fmtDate(email.sent_at || email.received_at)}</p>
                </div>
                <button className="icon-button" onClick={() => removeEmail(email.id)} aria-label="Delete email">
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </section>

          <div className="split-even">
            <section className="dossier-section">
              <h4>Stage history</h4>
              {history.length === 0 && <p className="muted">No history yet.</p>}
              {history.map((entry: any) => (
                <div key={entry.id} className="list-row">
                  <div>
                    <strong>
                      {entry.previous_stage ? labelFor(entry.previous_stage) : '—'} → {labelFor(entry.new_stage)}
                    </strong>
                    <p>{fmtDate(entry.changed_at)}</p>
                  </div>
                </div>
              ))}
            </section>

            <section className="dossier-section">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h4>Follow-up checklist</h4>
                {checklists.length === 0 && (
                  <button className="link-button" onClick={createChecklist}>
                    Create
                  </button>
                )}
              </div>
              {checklists.length === 0 && <p className="muted">No follow-up checklist yet.</p>}
              {checklists.map((list: any) => (
                <div key={list.id} className="stack">
                  <strong>{list.title}</strong>
                  {(list.items || []).map((item: any) => (
                    <div key={item.id} className={`check-row ${item.status === 'COMPLETED' ? 'is-done' : ''}`}>
                      <span>{item.title}</span>
                      {item.status !== 'COMPLETED' && (
                        <button className="link-button" onClick={() => completeItem(list.id, item.id)}>
                          Complete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </section>
          </div>
        </div>
      )}
    </article>
  )
}
