import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { APPLICATION_STAGES, DOCUMENT_TYPES, labelFor } from '../../app/constants'
import { Tag } from '../../components/ui'
import { payload } from '../../lib/form'
import { fmtDate } from '../../lib/format'
import { useApplicationsStore } from './store'
import { useConfirm } from '../../components/feedback/confirmContext'

export function ApplicationCard({ token, application, universityName, programName, show, err }: any) {
  const confirm = useConfirm()
  const [open, setOpen] = useState(false)
  const details = useApplicationsStore(state => state.details[application.id])
  const notes = details?.notes ?? []
  const documents = details?.documents ?? []
  const history = details?.history ?? []
  const checklists = details?.checklists ?? []
  const {
    loadDetails,
    updateStage: persistStage,
    archive: persistArchive,
    addNote: persistNote,
    removeNote: discardNote,
    addDocument: persistDocument,
    removeDocument: discardDocument,
    createChecklist: persistChecklist,
    completeItem: persistComplete,
  } = useApplicationsStore(useShallow(state => ({
    loadDetails: state.loadDetails,
    updateStage: state.updateStage,
    archive: state.archive,
    addNote: state.addNote,
    removeNote: state.removeNote,
    addDocument: state.addDocument,
    removeDocument: state.removeDocument,
    createChecklist: state.createChecklist,
    completeItem: state.completeItem,
  })))

  useEffect(() => {
    if (open) void loadDetails(token, application.id).catch(err)
  }, [open, application.id, token, loadDetails, err])

  const changeStage = async (stage: string) => {
    try {
      await persistStage(token, application.id, stage)
      show('Stage updated')
    } catch (e) {
      err(e)
    }
  }

  const archive = async () => {
    const accepted = await confirm({
      title: 'Archive this application?',
      message: 'It will leave the active pipeline but remain in your records.',
      confirmLabel: 'Archive application',
    })
    if (!accepted) return
    try {
      await persistArchive(token, application.id)
      show('Application archived')
    } catch (e) {
      err(e)
    }
  }

  const addNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const body = String(new FormData(form).get('body') || '')
    try {
      await persistNote(token, application.id, body)
      form.reset()
      show('Note added')
    } catch (e) {
      err(e)
    }
  }

  const removeNote = async (noteId: string) => {
    try {
      await discardNote(token, application.id, noteId)
    } catch (e) {
      err(e)
    }
  }

  const addDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = payload(form)
    try {
      await persistDocument(token, application.id, data)
      form.reset()
      show('Document added')
    } catch (e) {
      err(e)
    }
  }

  const removeDocument = async (documentId: string) => {
    try {
      await discardDocument(token, application.id, documentId)
    } catch (e) {
      err(e)
    }
  }

  const createChecklist = async () => {
    try {
      await persistChecklist(token, application.id, `${programName} checklist`)
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await persistComplete(token, application.id, checklistId, itemId)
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
