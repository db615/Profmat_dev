import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Mail, Trash2 } from 'lucide-react'
import { OUTREACH_STAGES, labelFor } from '../../app/constants'
import { Tag } from '../../components/ui'
import { payload } from '../../lib/form'
import { fmtDate } from '../../lib/format'
import * as api from '../../api/profmat'

export function OutreachCard({ token, thread, professorName, professorUniversity, show, err, onChanged }: any) {
  const [open, setOpen] = useState(false)
  const [emails, setEmails] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [checklists, setChecklists] = useState<any[]>([])

  const loadDetails = () => {
    Promise.all([
      api.getOutreachEmails(token, thread.id),
      api.getOutreachHistory(token, thread.id),
      api.getOutreachChecklist(token, thread.id),
    ])
      .then(([emailList, historyList, checklistList]) => {
        setEmails(emailList)
        setHistory(historyList)
        setChecklists(checklistList)
      })
      .catch(err)
  }

  useEffect(() => {
    if (open) loadDetails()
  }, [open, thread.id])

  const changeStage = async (stage: string) => {
    try {
      await api.updateOutreachStage(token, thread.id, { stage })
      show('Stage updated')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete this outreach thread?')) return
    try {
      await api.deleteOutreach(token, thread.id)
      show('Outreach deleted')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const addEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await api.addOutreachEmail(token, thread.id, data)
      form.reset()
      loadDetails()
      show('Email logged')
    } catch (e) {
      err(e)
    }
  }

  const removeEmail = async (emailId: string) => {
    try {
      await api.deleteOutreachEmail(token, thread.id, emailId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  const createChecklist = async () => {
    try {
      await api.createChecklist(token, {
        professor_outreach_id: thread.id,
        title: `${professorName} follow-up`,
        checklist_type: 'OUTREACH',
      })
      loadDetails()
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await api.completeChecklistItem(token, checklistId, itemId)
      loadDetails()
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
