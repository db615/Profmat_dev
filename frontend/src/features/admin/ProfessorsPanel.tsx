import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Panel, Empty, Tag } from '../../components/ui'
import * as adminApi from './adminApi'
import type { AdminProfessor, AdminUniversity } from './adminApi'

type Filters = { q: string; archived: string }

export function ProfessorsPanel({
  token,
  show,
  err,
}: {
  token: string
  show: (message: string) => void
  err: (error: unknown) => void
}) {
  const [rows, setRows] = useState<AdminProfessor[]>([])
  const [total, setTotal] = useState(0)
  const [universities, setUniversities] = useState<AdminUniversity[]>([])
  const [filters, setFilters] = useState<Filters>({ q: '', archived: '' })
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({
    university_id: '',
    name: '',
    email: '',
    designation: '',
    research_areas: '',
  })

  const load = async (current: Filters) => {
    try {
      const params: Record<string, string | number> = { limit: 100 }
      if (current.q.trim()) params.q = current.q.trim()
      if (current.archived) params.archived = current.archived
      const page = await adminApi.getProfessors(token, params)
      setRows(page.items)
      setTotal(page.total)
    } catch (error) {
      err(error)
    }
  }

  useEffect(() => {
    load(filters)
  }, [token, filters])

  useEffect(() => {
    adminApi
      .getUniversities(token, { limit: 100 })
      .then(page => setUniversities(page.items))
      .catch(err)
  }, [token])

  const run = async (id: string, action: () => Promise<unknown>, message: string) => {
    setBusy(id)
    try {
      await action()
      show(message)
      await load(filters)
    } catch (error) {
      err(error)
    } finally {
      setBusy('')
    }
  }

  const submitFilters = (event: FormEvent) => {
    event.preventDefault()
    setFilters({ q: search, archived: filters.archived })
  }

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.university_id) {
      err(new Error('Choose a university first.'))
      return
    }
    try {
      await adminApi.createProfessor(token, {
        university_id: form.university_id,
        name: form.name,
        email: form.email || null,
        designation: form.designation || null,
        research_areas: form.research_areas || null,
      })
      show('Professor created.')
      setForm({ university_id: form.university_id, name: '', email: '', designation: '', research_areas: '' })
      await load(filters)
    } catch (error) {
      err(error)
    }
  }

  return (
    <Panel
      title="Professors"
      subtitle={`${total} record${total === 1 ? '' : 's'}`}
      action={
        <form className="row" onSubmit={submitFilters}>
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search professors"
            aria-label="Search professors"
          />
          <select
            value={filters.archived}
            onChange={event => setFilters({ ...filters, archived: event.target.value })}
            aria-label="Archive filter"
          >
            <option value="">Active and archived</option>
            <option value="false">Active only</option>
            <option value="true">Archived only</option>
          </select>
          <button className="secondary-button" type="submit">
            Apply
          </button>
        </form>
      }
    >
      <form className="form-grid" onSubmit={create}>
        <div className="field">
          <label htmlFor="admin-professor-university">University</label>
          <select
            id="admin-professor-university"
            value={form.university_id}
            onChange={event => setForm({ ...form, university_id: event.target.value })}
            required
          >
            <option value="">Select a university</option>
            {universities.map(university => (
              <option key={university.id} value={university.id}>
                {university.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-professor-name">Name</label>
          <input
            id="admin-professor-name"
            value={form.name}
            onChange={event => setForm({ ...form, name: event.target.value })}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="admin-professor-email">Email</label>
          <input
            id="admin-professor-email"
            type="email"
            value={form.email}
            onChange={event => setForm({ ...form, email: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="admin-professor-designation">Designation</label>
          <input
            id="admin-professor-designation"
            value={form.designation}
            onChange={event => setForm({ ...form, designation: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="admin-professor-areas">Research areas</label>
          <input
            id="admin-professor-areas"
            value={form.research_areas}
            onChange={event => setForm({ ...form, research_areas: event.target.value })}
            placeholder="Comma separated"
          />
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit">
            Add professor
          </button>
        </div>
      </form>

      {rows.length === 0 && <Empty>No professors match these filters.</Empty>}
      {rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Professor</th>
                <th>University</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map(professor => (
                <tr key={professor.id}>
                  <td>
                    <strong>{professor.name}</strong>
                    <div className="muted">{professor.designation || professor.email || '—'}</div>
                  </td>
                  <td>{professor.university?.name || '—'}</td>
                  <td>
                    <div className="chips">
                      <Tag>{professor.is_verified ? 'Verified' : 'Unverified'}</Tag>
                      <Tag>{professor.is_visible ? 'Visible' : 'Hidden'}</Tag>
                      {professor.archived_at && <Tag>Archived</Tag>}
                    </div>
                  </td>
                  <td>
                    <div className="row">
                      <button
                        className="ghost-button"
                        disabled={busy === professor.id}
                        onClick={() =>
                          run(
                            professor.id,
                            () =>
                              professor.is_verified
                                ? adminApi.unverifyProfessor(token, professor.id)
                                : adminApi.verifyProfessor(token, professor.id),
                            professor.is_verified ? 'Professor unverified.' : 'Professor verified.',
                          )
                        }
                      >
                        {professor.is_verified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        className="ghost-button"
                        disabled={busy === professor.id}
                        onClick={() =>
                          run(
                            professor.id,
                            () => adminApi.setProfessorVisibility(token, professor.id, !professor.is_visible),
                            professor.is_visible ? 'Professor hidden.' : 'Professor visible.',
                          )
                        }
                      >
                        {professor.is_visible ? 'Hide' : 'Show'}
                      </button>
                      <button
                        className="ghost-button"
                        disabled={busy === professor.id}
                        onClick={() =>
                          run(
                            professor.id,
                            () =>
                              professor.archived_at
                                ? adminApi.restoreProfessor(token, professor.id)
                                : adminApi.archiveProfessor(token, professor.id),
                            professor.archived_at ? 'Professor restored.' : 'Professor archived.',
                          )
                        }
                      >
                        {professor.archived_at ? 'Restore' : 'Archive'}
                      </button>
                      <button
                        className="ghost-button"
                        disabled={busy === professor.id}
                        onClick={() => {
                          if (!window.confirm(`Delete ${professor.name}?`)) return
                          run(
                            professor.id,
                            () => adminApi.deleteProfessor(token, professor.id),
                            'Professor deleted.',
                          )
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
