import { useEffect } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Empty, Tag } from '../../components/ui'
import { labelFor } from '../../app/constants'
import { useNoticeStore, useToken } from '../../app/store'
import { useConfirm } from '../../components/feedback/confirmContext'
import { payload } from '../../lib/form'
import { fmtDate } from '../../lib/format'
import { useApplicationsStore } from '../applications/store'
import { useOutreachStore } from '../outreach/store'
import { useChecklistsStore } from './store'

export function ChecklistsTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const confirm = useConfirm()
  const {
    lists,
    load: loadChecklists,
    create: createChecklist,
    addItem: addChecklistItem,
    completeItem: completeChecklistItem,
    removeItem: removeChecklistItem,
    removeList: removeChecklist,
    changeStatus: changeChecklistStatus,
  } = useChecklistsStore(useShallow(state => ({
    lists: state.lists,
    load: state.load,
    create: state.create,
    addItem: state.addItem,
    completeItem: state.completeItem,
    removeItem: state.removeItem,
    removeList: state.removeList,
    changeStatus: state.changeStatus,
  })))
  const { applications, loadApplications } = useApplicationsStore(useShallow(state => ({
    applications: state.applications,
    loadApplications: state.loadApplications,
  })))
  const { threads, loadThreads } = useOutreachStore(useShallow(state => ({
    threads: state.threads,
    loadThreads: state.loadThreads,
  })))

  useEffect(() => {
    void loadChecklists(token).catch(err)
    void loadApplications(token).catch(err)
    void loadThreads(token).catch(err)
  }, [token, loadChecklists, loadApplications, loadThreads, err])

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const raw = payload(form)
    const [kind, id] = String(raw.target || '').split(':')
    const data: any = {
      title: raw.title,
      checklist_type: raw.checklist_type,
    }
    if (kind === 'application') data.university_application_id = id
    if (kind === 'outreach') data.professor_outreach_id = id
    try {
      await createChecklist(token, data)
      form.reset()
      show('Checklist created')
    } catch (e) {
      err(e)
    }
  }

  const addItem = async (checklistId: string) => {
    const title = window.prompt('Task title')
    if (!title) return
    try {
      await addChecklistItem(token, checklistId, title)
      show('Task added')
    } catch (e) {
      err(e)
    }
  }

  const completeItem = async (checklistId: string, itemId: string) => {
    try {
      await completeChecklistItem(token, checklistId, itemId)
    } catch (e) {
      err(e)
    }
  }

  const removeItem = async (checklistId: string, itemId: string) => {
    try {
      await removeChecklistItem(token, checklistId, itemId)
    } catch (e) {
      err(e)
    }
  }

  const removeList = async (checklistId: string) => {
    const accepted = await confirm({
      title: 'Delete this checklist?',
      message: 'Its tasks will be removed from your pipeline.',
      confirmLabel: 'Delete checklist',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await removeChecklist(token, checklistId)
      show('Checklist deleted')
    } catch (e) {
      err(e)
    }
  }

  const changeStatus = async (checklistId: string, status: string) => {
    try {
      await changeChecklistStatus(token, checklistId, status)
    } catch (e) {
      err(e)
    }
  }

  const targetName = (list: any) => {
    if (list.university_application_id) {
      const app = applications.find((item: any) => item.id === list.university_application_id)
      return app ? app.application_reference || labelFor(app.stage) : 'Unlinked application'
    }
    if (list.professor_outreach_id) {
      const thread = threads.find((item: any) => item.id === list.professor_outreach_id)
      return thread ? thread.purpose : 'Unlinked outreach'
    }
    return 'Unlinked'
  }

  return (
    <div className="stack">
      <PageHeader
        index="06 / Pipeline"
        title="Checklists"
        description="Break each application and outreach thread into dated next actions."
        actions={<Tag>{lists.length} checklists</Tag>}
      />

      <Panel title="New checklist" subtitle="Link it to an application or outreach thread">
        <form onSubmit={create} className="form-grid">
          <div className="field">
            <label>Title</label>
            <input aria-label="Title" name="title" required placeholder="PhD application checklist" />
          </div>
          <div className="field">
            <label>Type</label>
            <select aria-label="Type" name="checklist_type" defaultValue="APPLICATION">
              <option value="APPLICATION">{labelFor('APPLICATION')}</option>
              <option value="OUTREACH">{labelFor('OUTREACH')}</option>
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Target</label>
            <select aria-label="Target" name="target" required defaultValue="">
              <option value="" disabled>
                Choose a target
              </option>
              {applications.map((item: any) => (
                <option key={item.id} value={`application:${item.id}`}>
                  Application — {labelFor(item.stage)} ({fmtDate(item.deadline)})
                </option>
              ))}
              {threads.map((item: any) => (
                <option key={item.id} value={`outreach:${item.id}`}>
                  Outreach — {item.purpose}
                </option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1' }} className="form-actions">
            <button className="primary-button">
              <Plus size={16} aria-hidden="true" /> Create checklist
            </button>
          </div>
        </form>
      </Panel>

      <div className="stack">
        {lists.length === 0 && <Empty>No checklists yet. Create one above.</Empty>}
        {lists.map((list: any) => (
          <article key={list.id} className="dossier">
            <header className="dossier-head">
              <div className="dossier-title">
                <p className="folio">{labelFor(list.checklist_type)} / {targetName(list)}</p>
                <h3>{list.title}</h3>
                <p className="dossier-meta">{list.items?.length || 0} {list.items?.length === 1 ? 'task' : 'tasks'}</p>
              </div>
              <div className="dossier-controls">
                <select value={list.status || 'OPEN'} onChange={event => changeStatus(list.id, event.target.value)} aria-label={`Status for ${list.title}`}>
                  {['OPEN', 'IN_PROGRESS', 'COMPLETED'].map(status => (
                    <option key={status} value={status}>
                      {labelFor(status)}
                    </option>
                  ))}
                </select>
                <button className="ghost-button" onClick={() => removeList(list.id)} aria-label={`Delete ${list.title}`}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </header>
            <div className="dossier-controls">
              <button className="secondary-button" onClick={() => addItem(list.id)}>
                <Plus size={15} aria-hidden="true" /> Add task
              </button>
            </div>
            <div className="dossier-body">
              <section className="dossier-section">
                {list.items?.length === 0 && <p className="muted">No tasks yet.</p>}
                {(list.items || []).map((item: any) => (
                  <div key={item.id} className={`check-row ${item.status === 'COMPLETED' ? 'is-done' : ''}`}>
                    <span>{item.title}</span>
                    <div className="row">
                      <span className="folio">{item.due_date ? fmtDate(item.due_date) : 'No date'}</span>
                      {item.status !== 'COMPLETED' && (
                        <button className="link-button" onClick={() => completeItem(list.id, item.id)}>
                          Complete
                        </button>
                      )}
                      <button className="ghost-button" onClick={() => removeItem(list.id, item.id)} aria-label={`Delete ${item.title}`}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
