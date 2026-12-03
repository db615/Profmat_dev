import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { APPLICATION_STAGES, DOCUMENT_TYPES, labelFor } from '../../app/constants'
import { Tag } from '../../components/ui'
import { payload } from '../../lib/form'
import { fmtDate } from '../../lib/format'
import * as api from '../../api/profmat'

export function ApplicationCard({ token, application, universityName, programName, show, err, onChanged }: any) {
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState<any[]>([])
  const [documents, setDocuments] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [checklists, setChecklists] = useState<any[]>([])

  const loadDetails = () => {
    Promise.all([
      api.getApplicationNotes(token, application.id),
      api.getApplicationDocuments(token, application.id),
      api.getApplicationHistory(token, application.id),
      api.getApplicationChecklist(token, application.id),
    ])
      .then(([noteList, documentList, historyList, checklistList]) => {
        setNotes(noteList)
        setDocuments(documentList)
        setHistory(historyList)
        setChecklists(checklistList)
      })
      .catch(err)
  }

  useEffect(() => {
    if (open) loadDetails()
  }, [open, application.id])

  const changeStage = async (stage: string) => {
    try {
      await api.updateApplicationStage(token, application.id, { stage })
      show('Stage updated')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const archive = async () => {
    if (!window.confirm('Archive this application?')) return
    try {
      await api.archiveApplication(token, application.id)
      show('Application archived')
      onChanged()
    } catch (e) {
      err(e)
    }
  }

  const addNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const body = String(new FormData(form).get('body') || '')
    try {
      await api.addApplicationNote(token, application.id, { body })
      form.reset()
      loadDetails()
      show('Note added')
    } catch (e) {
      err(e)
    }
  }

  const removeNote = async (noteId: string) => {
    try {
      await api.deleteApplicationNote(token, application.id, noteId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  const addDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await api.addApplicationDocument(token, application.id, data)
      form.reset()
      loadDetails()
      show('Document added')
    } catch (e) {
      err(e)
    }
  }

  const removeDocument = async (documentId: string) => {
    try {
      await api.deleteApplicationDocument(token, application.id, documentId)
      loadDetails()
    } catch (e) {
      err(e)
    }
  }

  const createChecklist = async () => {
    try {
      await api.createChecklist(token, {
        university_application_id: application.id,
        title: `${programName} checklist`,
        checklist_type: 'APPLICATION',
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
          <p className="folio">Application / {application.application_reference || labelFor(application.stage)}</p>
          <h3>
            {programName} <span>at</span> {universityName}
          </h3>
          <p className="dossier-meta">
            {fmtDate(application.deadline)} · Stage {labelFor(application.stage)}
          </p>
        </div>
        {application.archived_at && (
          <div className="row">
            <Tag tone="danger">Archived</Tag>
          </div>
        )}
      </header>

      <div className="dossier-controls">
        <select
          value={application.stage || 'SAVED'}
          onChange={event => changeStage(event.target.value)}
          aria-label={`Stage for ${programName} at ${universityName}`}
        >
          {APPLICATION_STAGES.map(stage => (
            <option key={stage} value={stage}>
              {labelFor(stage)}
            </option>
          ))}
        </select>
        <button className="secondary-button" onClick={() => setOpen(!open)}>
          {open ? 'Hide details' : 'Open details'}
        </button>
        {!application.archived_at && (
          <button className="ghost-button" onClick={archive}>
            <Trash2 size={14} aria-hidden="true" /> Archive
          </button>
        )}
      </div>

      {open && (
        <div className="dossier-body">
          <div className="split-even">
            <section className="dossier-section">
              <h4>Notes</h4>
              <form onSubmit={addNote} className="row">
                <input name="body" required placeholder="Add a note" aria-label="Note" style={{ flex: '1 1 180px' }} />
                <button className="secondary-button">
                  <Plus size={14} aria-hidden="true" /> Add
                </button>
              </form>
              {notes.length === 0 && <p className="muted">No notes yet.</p>}
              {notes.map((note: any) => (
                <div key={note.id} className="list-row">
                  <p className="muted" style={{ margin: 0 }}>
                    {note.body}
                  </p>
                  <button className="icon-button" onClick={() => removeNote(note.id)} aria-label="Delete note">
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </section>

            <section className="dossier-section">
              <h4>Documents</h4>
              <form onSubmit={addDocument} className="row">
                <select name="document_type" defaultValue="TRANSCRIPT" aria-label="Document type">
                  {DOCUMENT_TYPES.map(type => (
                    <option key={type} value={type}>
                      {labelFor(type)}
                    </option>
                  ))}
                </select>
                <input
                  name="file_url"
                  required
                  placeholder="https://…"
                  aria-label="Document URL"
                  style={{ flex: '1 1 160px' }}
                />
                <button className="secondary-button">
                  <Plus size={14} aria-hidden="true" /> Add
                </button>
              </form>
              {documents.length === 0 && <p className="muted">No documents yet.</p>}
              {documents.map((document: any) => (
                <div key={document.id} className="list-row">
                  <div>
                    <strong>{labelFor(document.document_type)}</strong>
                    <p>{document.file_url}</p>
                  </div>
                  <button className="icon-button" onClick={() => removeDocument(document.id)} aria-label="Delete document">
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </section>
          </div>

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
                <h4>Checklist</h4>
                {checklists.length === 0 && (
                  <button className="link-button" onClick={createChecklist}>
                    Create
                  </button>
                )}
              </div>
              {checklists.length === 0 && <p className="muted">No checklist for this application.</p>}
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
