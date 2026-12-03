import { useCallback, useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Panel, Empty } from '../../components/ui'
import { useConfirm } from '../../components/feedback/confirmContext'
import * as adminApi from './adminApi'
import type {
  AdminCountry,
  AdminDepartment,
  AdminFunding,
  AdminProgram,
  AdminPublication,
  AdminResearchInterest,
  AdminUniversity,
  AdminVisa,
} from './adminApi'

type Common = {
  token: string
  show: (message: string) => void
  err: (error: unknown) => void
}

type Option = { value: string; label: string }

type Field = {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'select' | 'date' | 'number'
  required?: boolean
  placeholder?: string
  options?: Option[]
  immutable?: boolean
}

type Column<T> = {
  label: string
  render: (row: T) => ReactNode
}

type CrudSectionProps<T> = Common & {
  id: string
  title: string
  singular: string
  empty: string
  fields: Field[]
  columns: Column<T>[]
  load: (token: string) => Promise<T[]>
  create: (token: string, data: Record<string, unknown>) => Promise<unknown>
  update?: (token: string, id: string, data: Record<string, unknown>) => Promise<unknown>
  remove: (token: string, row: T) => Promise<unknown>
  idOf: (row: T) => string
  refreshKey?: number
  onChanged?: () => void
  canEdit?: boolean
}

const loadCountries = async (token: string) =>
  (await adminApi.getCountries(token, { limit: 200 })).items
const loadUniversities = async (token: string) =>
  (await adminApi.getUniversities(token, { limit: 100 })).items
const loadDepartments = async (token: string) =>
  (await adminApi.getDepartments(token, { limit: 200 })).items
const loadPrograms = async (token: string) =>
  (await adminApi.getPrograms(token, { limit: 200 })).items
const loadFunding = async (token: string) =>
  (await adminApi.getFunding(token, { limit: 200 })).items
const loadVisas = async (token: string) =>
  (await adminApi.getVisas(token, { limit: 200 })).items

function blankForm(fields: Field[]) {
  return Object.fromEntries(fields.map(field => [field.name, '']))
}

function rowToForm<T>(row: T, fields: Field[]) {
  return Object.fromEntries(
    fields.map(field => {
      const value = (row as Record<string, unknown>)[field.name]
      return [field.name, value == null ? '' : String(value)]
    }),
  )
}

function formPayload(form: Record<string, string>, fields: Field[], editing: boolean) {
  return Object.fromEntries(
    fields
      .filter(field => !editing || !field.immutable)
      .map(field => {
        const raw = form[field.name] ?? ''
        if (field.type === 'number') {
          return [field.name, raw.trim() === '' ? null : Number(raw)]
        }
        return [field.name, raw.trim() === '' ? null : raw]
      }),
  )
}

function CrudSection<T>({
  token,
  show,
  err,
  id,
  title,
  singular,
  empty,
  fields,
  columns,
  load,
  create,
  update,
  remove,
  idOf,
  refreshKey = 0,
  onChanged,
  canEdit = true,
}: CrudSectionProps<T>) {
  const confirm = useConfirm()
  const [rows, setRows] = useState<T[]>([])
  const [form, setForm] = useState<Record<string, string>>(() => blankForm(fields))
  const [editingId, setEditingId] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    load(token)
      .then(items => {
        if (active) setRows(items)
      })
      .catch(error => {
        if (active) err(error)
      })
    return () => {
      active = false
    }
  }, [token, load, err, refreshKey])

  const loadRows = async () => {
    try {
      setRows(await load(token))
    } catch (error) {
      err(error)
    }
  }

  const resetForm = () => {
    setEditingId('')
    setForm(blankForm(fields))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const data = formPayload(form, fields, Boolean(editingId))
      if (editingId && update) {
        await update(token, editingId, data)
        show(`${singular} updated.`)
      } else {
        await create(token, data)
        show(`${singular} created.`)
      }
      resetForm()
      if (onChanged) onChanged()
      else await loadRows()
    } catch (error) {
      err(error)
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (row: T) => {
    setEditingId(idOf(row))
    setForm(rowToForm(row, fields))
  }

  const removeRow = async (row: T) => {
    const accepted = await confirm({
      title: `Delete this ${singular.toLowerCase()}?`,
      message: 'This action cannot be undone.',
      confirmLabel: `Delete ${singular.toLowerCase()}`,
      tone: 'danger',
    })
    if (!accepted) return
    setBusy(true)
    try {
      await remove(token, row)
      show(`${singular} deleted.`)
      if (idOf(row) === editingId) resetForm()
      if (onChanged) onChanged()
      else await loadRows()
    } catch (error) {
      err(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel id={id} title={title} subtitle={`${rows.length} record${rows.length === 1 ? '' : 's'}`}>
      <form className="form-grid" onSubmit={submit}>
        {fields.map(field => (
          <div
            key={field.name}
            className="field"
            style={field.type === 'textarea' ? { gridColumn: '1 / -1' } : undefined}
          >
            <label htmlFor={`${id}-${field.name}`}>{field.label}</label>
            {field.type === 'textarea' && (
              <textarea
                id={`${id}-${field.name}`}
                value={form[field.name] || ''}
                onChange={event => setForm({ ...form, [field.name]: event.target.value })}
                placeholder={field.placeholder}
              />
            )}
            {field.type === 'select' && (
              <select
                id={`${id}-${field.name}`}
                value={form[field.name] || ''}
                onChange={event => setForm({ ...form, [field.name]: event.target.value })}
                required={field.required}
              >
                <option value="">{field.required ? `Select ${field.label.toLowerCase()}` : 'None'}</option>
                {(field.options || []).map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
            {(!field.type || field.type === 'text' || field.type === 'date' || field.type === 'number') && (
              <input
                id={`${id}-${field.name}`}
                type={field.type || 'text'}
                value={form[field.name] || ''}
                onChange={event => setForm({ ...form, [field.name]: event.target.value })}
                placeholder={field.placeholder}
                required={field.required}
              />
            )}
          </div>
        ))}
        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={busy}>
            {editingId ? `Save ${singular.toLowerCase()}` : `Add ${singular.toLowerCase()}`}
          </button>
          {editingId && (
            <button className="ghost-button" type="button" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {rows.length === 0 && <Empty>{empty}</Empty>}
      {rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                {columns.map(column => (
                  <th key={column.label}>{column.label}</th>
                ))}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={idOf(row)}>
                  {columns.map(column => (
                    <td key={column.label}>{column.render(row)}</td>
                  ))}
                  <td>
                    <div className="row">
                      {canEdit && update && (
                        <button
                          className="ghost-button"
                          disabled={busy}
                          onClick={() => startEdit(row)}
                        >
                          Edit
                        </button>
                      )}
                      <button className="ghost-button" disabled={busy} onClick={() => removeRow(row)}>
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

const truncate = (value: string | null | undefined) => {
  if (!value) return '—'
  return value.length > 90 ? `${value.slice(0, 90)}…` : value
}

function PublicationSection({
  token,
  show,
  err,
  professorId,
  professors,
}: Common & { professorId: string; professors: { id: string; name: string }[] }) {
  const load = useCallback(
    (authToken: string) => adminApi.getPublications(authToken, professorId),
    [professorId],
  )
  if (!professorId) {
    return (
      <Panel id="admin-publications" title="Publications" subtitle="Choose a professor">
        <Empty>Select a professor to manage publications.</Empty>
      </Panel>
    )
  }
  const professorName = professors.find(item => item.id === professorId)?.name || 'Professor'
  return (
    <CrudSection<AdminPublication>
      key={`publications-${professorId}`}
      token={token}
      show={show}
      err={err}
      id="admin-publications"
      title="Publications"
      singular="Publication"
      empty={`No publications for ${professorName}.`}
      load={load}
      create={(authToken, data) => adminApi.createPublication(authToken, professorId, data)}
      update={(authToken, id, data) => adminApi.updatePublication(authToken, id, data)}
      remove={(authToken, row) => adminApi.deletePublication(authToken, row.id)}
      idOf={row => row.id}
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'venue', label: 'Venue' },
        { name: 'year', label: 'Year', type: 'number', placeholder: '2026' },
        { name: 'status', label: 'Status', placeholder: 'Published' },
        { name: 'url', label: 'URL' },
        { name: 'doi', label: 'DOI' },
      ]}
      columns={[
        {
          label: 'Publication',
          render: row => (
            <>
              <strong>{row.title}</strong>
              <div className="muted">{row.venue || 'No venue'}</div>
            </>
          ),
        },
        { label: 'Year', render: row => row.year || '—' },
        { label: 'Status', render: row => row.status || '—' },
      ]}
    />
  )
}

function ResearchInterestSection({
  token,
  show,
  err,
  professorId,
  professors,
}: Common & { professorId: string; professors: { id: string; name: string }[] }) {
  const load = useCallback(
    (authToken: string) => adminApi.getResearchInterests(authToken, professorId),
    [professorId],
  )
  if (!professorId) {
    return (
      <Panel id="admin-research-interests" title="Research interests" subtitle="Choose a professor">
        <Empty>Select a professor to manage research interests.</Empty>
      </Panel>
    )
  }
  const professorName = professors.find(item => item.id === professorId)?.name || 'Professor'
  return (
    <CrudSection<AdminResearchInterest>
      key={`interests-${professorId}`}
      token={token}
      show={show}
      err={err}
      id="admin-research-interests"
      title="Research interests"
      singular="Research interest"
      empty={`No research interests for ${professorName}.`}
      load={load}
      create={(authToken, data) => adminApi.createResearchInterest(authToken, professorId, data)}
      remove={(authToken, row) => adminApi.deleteResearchInterest(authToken, row.id)}
      idOf={row => row.id}
      canEdit={false}
      fields={[{ name: 'name', label: 'Interest', required: true }]}
      columns={[
        { label: 'Interest', render: row => <strong>{row.name}</strong> },
        { label: 'Professor', render: () => professorName },
      ]}
    />
  )
}

export function CatalogPanel({ token, show, err }: Common) {
  const [countries, setCountries] = useState<AdminCountry[]>([])
  const [universities, setUniversities] = useState<AdminUniversity[]>([])
  const [professors, setProfessors] = useState<{ id: string; name: string }[]>([])
  const [professorId, setProfessorId] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([
      adminApi.getCountries(token, { limit: 200 }),
      adminApi.getUniversities(token, { limit: 100 }),
      adminApi.getProfessors(token, { limit: 100 }),
    ])
      .then(([countryPage, universityPage, professorPage]) => {
        if (!active) return
        setCountries(countryPage.items)
        setUniversities(universityPage.items)
        setProfessors(professorPage.items)
      })
      .catch(err)
    return () => {
      active = false
    }
  }, [token, refreshKey, err])

  const changed = () => setRefreshKey(current => current + 1)
  const countryOptions = countries.map(item => ({
    value: item.country_code,
    label: `${item.name} (${item.country_code})`,
  }))
  const universityOptions = universities.map(item => ({
    value: item.id,
    label: item.name,
  }))
  const professorOptions = professors.map(item => ({
    value: item.id,
    label: item.name,
  }))
  const universityName = (id: string) => universities.find(item => item.id === id)?.name || '—'
  const professorName = (id: string) => professors.find(item => item.id === id)?.name || '—'
  const activeProfessorId = professorId || professors[0]?.id || ''

  return (
    <div className="stack">
      <CrudSection<AdminCountry>
        token={token}
        show={show}
        err={err}
        id="admin-countries"
        title="Countries"
        singular="Country"
        empty="No countries yet."
        refreshKey={refreshKey}
        onChanged={changed}
        load={loadCountries}
        create={(authToken, data) => adminApi.createCountry(authToken, data)}
        update={(authToken, id, data) => adminApi.updateCountry(authToken, id, data)}
        remove={(authToken, row) => adminApi.deleteCountry(authToken, row.country_code)}
        idOf={row => row.country_code}
        fields={[
          { name: 'country_code', label: 'Country code', required: true, immutable: true, placeholder: 'US' },
          { name: 'name', label: 'Country name', required: true },
          { name: 'living_cost', label: 'Living cost' },
          { name: 'study_information', label: 'Study information', type: 'textarea' },
        ]}
        columns={[
          { label: 'Country', render: row => <strong>{row.name}</strong> },
          { label: 'Code', render: row => row.country_code },
          { label: 'Living cost', render: row => row.living_cost || '—' },
          { label: 'Study information', render: row => truncate(row.study_information) },
        ]}
      />

      <CrudSection<AdminUniversity>
        token={token}
        show={show}
        err={err}
        id="admin-universities"
        title="Universities"
        singular="University"
        empty="No universities yet."
        refreshKey={refreshKey}
        onChanged={changed}
        load={loadUniversities}
        create={(authToken, data) => adminApi.createUniversity(authToken, data)}
        update={(authToken, id, data) => adminApi.updateUniversity(authToken, id, data)}
        remove={(authToken, row) => adminApi.deleteUniversity(authToken, row.id)}
        idOf={row => row.id}
        fields={[
          { name: 'name', label: 'University name', required: true },
          { name: 'country_code', label: 'Country', type: 'select', required: true, options: countryOptions },
          { name: 'ranking', label: 'Ranking' },
          { name: 'website', label: 'Website' },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]}
        columns={[
          { label: 'University', render: row => <strong>{row.name}</strong> },
          { label: 'Country', render: row => row.country_code },
          { label: 'Ranking', render: row => row.ranking || '—' },
          { label: 'Website', render: row => row.website || '—' },
        ]}
      />

      <CrudSection<AdminDepartment>
        token={token}
        show={show}
        err={err}
        id="admin-departments"
        title="Departments"
        singular="Department"
        empty="No departments yet."
        refreshKey={refreshKey}
        load={loadDepartments}
        create={(authToken, data) => adminApi.createDepartment(authToken, data)}
        update={(authToken, id, data) => adminApi.updateDepartment(authToken, id, data)}
        remove={(authToken, row) => adminApi.deleteDepartment(authToken, row.id)}
        idOf={row => row.id}
        fields={[
          {
            name: 'university_id',
            label: 'University',
            type: 'select',
            required: true,
            options: universityOptions,
          },
          { name: 'name', label: 'Department name', required: true },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]}
        columns={[
          { label: 'Department', render: row => <strong>{row.name}</strong> },
          { label: 'University', render: row => universityName(row.university_id) },
          { label: 'Description', render: row => truncate(row.description) },
        ]}
      />

      <CrudSection<AdminProgram>
        token={token}
        show={show}
        err={err}
        id="admin-programs"
        title="Programmes"
        singular="Programme"
        empty="No programmes yet."
        refreshKey={refreshKey}
        load={loadPrograms}
        create={(authToken, data) => adminApi.createProgram(authToken, data)}
        update={(authToken, id, data) => adminApi.updateProgram(authToken, id, data)}
        remove={(authToken, row) => adminApi.deleteProgram(authToken, row.id)}
        idOf={row => row.id}
        fields={[
          {
            name: 'university_id',
            label: 'University',
            type: 'select',
            required: true,
            options: universityOptions,
          },
          { name: 'name', label: 'Programme name', required: true },
          { name: 'degree_level', label: 'Degree level', placeholder: 'PhD' },
          { name: 'field_of_study', label: 'Field of study' },
          { name: 'application_deadline', label: 'Application deadline', type: 'date' },
          { name: 'application_url', label: 'Application URL' },
          { name: 'admission_requirements', label: 'Admission requirements', type: 'textarea' },
        ]}
        columns={[
          {
            label: 'Programme',
            render: row => (
              <>
                <strong>{row.name}</strong>
                <div className="muted">{row.field_of_study || 'No field'}</div>
              </>
            ),
          },
          { label: 'University', render: row => universityName(row.university_id) },
          { label: 'Degree', render: row => row.degree_level || '—' },
          { label: 'Deadline', render: row => row.application_deadline || '—' },
        ]}
      />

      <CrudSection<AdminFunding>
        token={token}
        show={show}
        err={err}
        id="admin-funding"
        title="Funding"
        singular="Funding record"
        empty="No funding records yet."
        refreshKey={refreshKey}
        load={loadFunding}
        create={(authToken, data) => adminApi.createFunding(authToken, data)}
        update={(authToken, id, data) => adminApi.updateFunding(authToken, id, data)}
        remove={(authToken, row) => adminApi.deleteFunding(authToken, row.id)}
        idOf={row => row.id}
        fields={[
          {
            name: 'university_id',
            label: 'University',
            type: 'select',
            options: universityOptions,
          },
          { name: 'title', label: 'Title', required: true },
          { name: 'funding_type', label: 'Funding type', placeholder: 'Scholarship' },
          { name: 'amount', label: 'Amount' },
          { name: 'deadline', label: 'Deadline', type: 'date' },
          { name: 'application_url', label: 'Application URL' },
          { name: 'eligibility', label: 'Eligibility', type: 'textarea' },
        ]}
        columns={[
          {
            label: 'Funding',
            render: row => (
              <>
                <strong>{row.title}</strong>
                <div className="muted">{row.funding_type || 'No type'}</div>
              </>
            ),
          },
          {
            label: 'University',
            render: row => (row.university_id ? universityName(row.university_id) : 'All universities'),
          },
          { label: 'Amount', render: row => row.amount || '—' },
          { label: 'Deadline', render: row => row.deadline || '—' },
        ]}
      />

      <CrudSection<AdminVisa>
        token={token}
        show={show}
        err={err}
        id="admin-visas"
        title="Visas"
        singular="Visa record"
        empty="No visa records yet."
        refreshKey={refreshKey}
        load={loadVisas}
        create={(authToken, data) => adminApi.createVisa(authToken, data)}
        update={(authToken, id, data) => adminApi.updateVisa(authToken, id, data)}
        remove={(authToken, row) => adminApi.deleteVisa(authToken, row.id)}
        idOf={row => row.id}
        fields={[
          {
            name: 'country_code',
            label: 'Country',
            type: 'select',
            required: true,
            options: countryOptions,
          },
          { name: 'visa_type', label: 'Visa type', placeholder: 'Student visa' },
          { name: 'processing_time', label: 'Processing time' },
          { name: 'requirements', label: 'Requirements', type: 'textarea' },
        ]}
        columns={[
          { label: 'Country', render: row => row.country_code },
          { label: 'Visa type', render: row => row.visa_type || '—' },
          { label: 'Processing time', render: row => row.processing_time || '—' },
          { label: 'Requirements', render: row => truncate(row.requirements) },
        ]}
      />

      <Panel
        id="admin-professor-details"
        title="Professor publications and interests"
        subtitle={`${professors.length} professor${professors.length === 1 ? '' : 's'} available`}
        action={
          <select
            value={activeProfessorId}
            onChange={event => setProfessorId(event.target.value)}
            aria-label="Professor for publications and research interests"
          >
            <option value="">Select a professor</option>
            {professorOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        }
      >
        <p className="muted">
          Manage publications and research interests for{' '}
          <strong>{professorName(activeProfessorId)}</strong>.
        </p>
      </Panel>
      <PublicationSection
        token={token}
        show={show}
        err={err}
        professorId={activeProfessorId}
        professors={professors}
      />
      <ResearchInterestSection
        token={token}
        show={show}
        err={err}
        professorId={activeProfessorId}
        professors={professors}
      />
    </div>
  )
}
