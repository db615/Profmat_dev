import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Panel, Tag } from '../../components/ui'
import { DataTable } from '../../components/data/DataTable'
import type { DataTableColumn } from '../../components/data/DataTable'
import { useConfirm } from '../../components/feedback/confirmContext'
import { usePaginatedResource } from '../../hooks/usePaginatedResource'
import * as adminApi from './adminApi'
import type { AdminProfessor, AdminUniversity } from './adminApi'

type ProfessorFilters = { q: string; archived: string }

const emptyForm = {
  university_id: '',
  name: '',
  email: '',
  phone: '',
  designation: '',
  research_areas: '',
}

export function ProfessorsPanel({
  token,
  show,
  err,
}: {
  token: string
  show: (message: string) => void
  err: (error: unknown) => void
}) {
  const confirm = useConfirm()
  const [search, setSearch] = useState('')
  const [universities, setUniversities] = useState<AdminUniversity[]>([])
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState(emptyForm)
  const {
    rows,
    total,
    page,
    pageSize,
    filters,
    loading,
    error,
    setPage,
    setPageSize,
    setFilters,
    reload,
  } = usePaginatedResource<AdminProfessor, ProfessorFilters>({
    load: params => {
      const query: Record<string, string | number> = { ...params }
      if (!params.q.trim()) delete query.q
      if (!params.archived) delete query.archived
      return adminApi.getProfessors(token, query)
    },
    initialFilters: { q: '', archived: '' },
    initialPageSize: 25,
    onError: err,
  })

  useEffect(() => {
    adminApi
      .getUniversities(token, { limit: 100 })
      .then(result => setUniversities(result.items))
      .catch(err)
  }, [token, err])

  const submitFilters = (event: FormEvent) => {
    event.preventDefault()
    setFilters({ ...filters, q: search })
  }

  const run = async (id: string, action: () => Promise<unknown>, message: string) => {
    setBusy(id)
    try {
      await action()
      show(message)
      reload()
    } catch (failure) {
      err(failure)
    } finally {
      setBusy('')
    }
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
        phone: form.phone || null,
        designation: form.designation || null,
        research_areas: form.research_areas || null,
      })
      show('Professor created.')
      setForm({ ...form, name: '', email: '', phone: '', designation: '', research_areas: '' })
      reload()
    } catch (failure) {
      err(failure)
    }
  }

  const columns: DataTableColumn<AdminProfessor>[] = [
    {
      key: 'professor',
      header: 'Professor',
      cell: professor => (
        <>
          <strong>{professor.name}</strong>
          <div className="muted">{professor.designation || professor.email || '—'}</div>
        </>
      ),
    },
    {
      key: 'university',
      header: 'University',
      cell: professor => professor.university?.name || '—',
    },
    {
      key: 'status',
      header: 'Status',
      cell: professor => (
        <div className="chips">
          <Tag>{professor.is_verified ? 'Verified' : 'Unverified'}</Tag>
          <Tag>{professor.is_visible ? 'Visible' : 'Hidden'}</Tag>
          {professor.archived_at && <Tag>Archived</Tag>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: professor => (
        <div className="row table-actions">
          <button
            className="ghost-button button-small"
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
            className="ghost-button button-small"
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
            className="ghost-button button-small"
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
            className="ghost-button button-small danger-text"
            disabled={busy === professor.id}
            onClick={async () => {
              const accepted = await confirm({
                title: 'Delete this professor?',
                message: `${professor.name} and their associated records will be removed. This cannot be undone.`,
                confirmLabel: 'Delete professor',
                tone: 'danger',
              })
              if (!accepted) return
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
      ),
    },
  ]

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
          <label htmlFor="admin-professor-phone">Phone</label>
          <input
            id="admin-professor-phone"
            type="tel"
            value={form.phone}
            onChange={event => setForm({ ...form, phone: event.target.value })}
            placeholder="Include the country code"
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

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={professor => professor.id}
        loading={loading}
        error={error}
        empty="No professors match these filters."
        caption="Professor directory"
        pagination={{
          page,
          pageSize,
          total,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
      />
    </Panel>
  )
}
