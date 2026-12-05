import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Download, FileText, FlaskConical, Plus, ShieldCheck, Sparkles, Trash2, Upload } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Tag } from '../../components/ui'
import { CV_FIELD_LABELS, cvFieldValues } from './cvFields'
import { labelFor } from '../../app/constants'
import { useNoticeStore, useToken } from '../../app/store'
import { payload } from '../../lib/form'
import { fmtDate, formatBytes } from '../../lib/format'
import * as api from '../../api/profmat'
import { useProfileStore } from './store'
import { useConfirm } from '../../components/feedback/confirmContext'

export function ProfileTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const confirm = useConfirm()
  const {
    academic,
    research,
    cvs,
    preferences,
    completeness,
    degrees,
    scores,
    experiences,
    publications,
    load,
    saveAcademic: persistAcademic,
    saveResearch: persistResearch,
    uploadCv,
    deleteCv: removeCvFile,
    applyCv: applyCvToProfile,
    addPreference: persistPreference,
    deletePreference: discardPreference,
    addDegree: persistDegree,
    deleteDegree: discardDegree,
    addScore: persistScore,
    deleteScore: discardScore,
    addExperience: persistExperience,
    deleteExperience: discardExperience,
    addPublication: persistPublication,
    deletePublication: discardPublication,
  } = useProfileStore(useShallow(state => ({
    academic: state.academic,
    research: state.research,
    cvs: state.cvs,
    preferences: state.preferences,
    completeness: state.completeness,
    degrees: state.degrees,
    scores: state.scores,
    experiences: state.experiences,
    publications: state.publications,
    load: state.load,
    saveAcademic: state.saveAcademic,
    saveResearch: state.saveResearch,
    uploadCv: state.uploadCv,
    deleteCv: state.deleteCv,
    applyCv: state.applyCv,
    addPreference: state.addPreference,
    deletePreference: state.deletePreference,
    addDegree: state.addDegree,
    deleteDegree: state.deleteDegree,
    addScore: state.addScore,
    deleteScore: state.deleteScore,
    addExperience: state.addExperience,
    deleteExperience: state.deleteExperience,
    addPublication: state.addPublication,
    deletePublication: state.deletePublication,
  })))
  const [selectedCvId, setSelectedCvId] = useState('')
  const [applySelection, setApplySelection] = useState<Record<string, boolean>>({})
  const [overwrite, setOverwrite] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [fileName, setFileName] = useState('')

  useEffect(() => {
    void load(token)
  }, [token, load])

  const selectedCv = cvs.find((item) => item.id === selectedCvId)
  const selectedValues = cvFieldValues(selectedCv?.parsed_data)

  const saveAcademic = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await persistAcademic(token, payload(event.currentTarget, ['graduation_year']))
      show('Academic profile saved')
    } catch (e) {
      err(e)
    }
  }

  const saveResearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await persistResearch(token, payload(event.currentTarget))
      show('Research profile saved')
    } catch (e) {
      err(e)
    }
  }

  const addCv = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const fileInput = form.elements.namedItem('file') as HTMLInputElement
    const versionInput = form.elements.namedItem('version') as HTMLInputElement
    const file = fileInput.files?.[0]
    if (!file) {
      err(new Error('Choose a PDF, DOCX, or TXT file.'))
      return
    }
    setUploading(true)
    try {
      const created = await uploadCv(token, file, versionInput.value)
      form.reset()
      setFileName('')
      setSelectedCvId(created.id)
      setApplySelection(
        Object.fromEntries(
          Object.keys(cvFieldValues(created.parsed_data)).map((key) => [key, true]),
        ),
      )
      show(`Parsed ${created.original_filename}. Review the detected fields below.`)
    } catch (e) {
      err(e)
    } finally {
      setUploading(false)
    }
  }

  const uploadSample = async () => {
    setUploading(true)
    try {
      const response = await fetch('/sample-cv.docx')
      if (!response.ok) throw new Error('The sample CV could not be loaded.')
      const blob = await response.blob()
      const file = new File([blob], 'profmat-sample-cv.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      const created = await uploadCv(token, file, 'Sample CV')
      setSelectedCvId(created.id)
      setApplySelection(
        Object.fromEntries(
          Object.keys(cvFieldValues(created.parsed_data)).map((key) => [key, true]),
        ),
      )
      show('Sample CV parsed. Review the detected fields below before applying.')
    } catch (e) {
      err(e)
    } finally {
      setUploading(false)
    }
  }

  const selectCv = (cv: any) => {
    setSelectedCvId(cv.id)
    setApplySelection(
      Object.fromEntries(Object.keys(cvFieldValues(cv.parsed_data)).map((key) => [key, true])),
    )
    setOverwrite(false)
  }

  const removeCv = async (id: string) => {
    const accepted = await confirm({
      title: 'Delete this CV?',
      message: 'The uploaded file and any parsed preview will be removed.',
      confirmLabel: 'Delete CV',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await removeCvFile(token, id)
      if (selectedCvId === id) {
        setSelectedCvId('')
        setApplySelection({})
      }
      show('CV deleted')
    } catch (e) {
      err(e)
    }
  }

  const downloadCv = async (cv: any) => {
    try {
      await api.downloadCV(token, cv.id, cv.original_filename || 'cv')
    } catch (e) {
      err(e)
    }
  }

  const applyCv = async () => {
    if (!selectedCv) return
    const fields = Object.keys(selectedValues).filter((key) => applySelection[key])
    if (fields.length === 0) {
      err(new Error('Select at least one field to apply.'))
      return
    }
    setApplying(true)
    try {
      const result = await applyCvToProfile(token, selectedCv.id, { fields, overwrite })
      const skipped = result.skipped?.length ? ` · ${result.skipped.length} skipped` : ''
      show(
        `Applied ${result.applied.length} field${result.applied.length === 1 ? '' : 's'}${skipped}. ` +
          `Profile is now ${result.completeness.percentage}% complete.`,
      )
    } catch (e) {
      err(e)
    } finally {
      setApplying(false)
    }
  }

  const addPreference = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await persistPreference(token, payload(form, ['priority']))
      form.reset()
      show('Preference added')
    } catch (e) {
      err(e)
    }
  }

  const removePreference = async (id: string) => {
    try {
      await discardPreference(token, id)
    } catch (e) {
      err(e)
    }
  }

  const addDegree = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await persistDegree(token, payload(form, ['start_year', 'end_year'], ['is_current']))
      form.reset()
      show('Degree added')
    } catch (e) {
      err(e)
    }
  }

  const addScore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await persistScore(token, payload(form))
      form.reset()
      show('Test score added')
    } catch (e) {
      err(e)
    }
  }

  const addExperience = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await persistExperience(token, payload(form, [], ['is_current']))
      form.reset()
      show('Research experience added')
    } catch (e) {
      err(e)
    }
  }

  const addPublication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await persistPublication(token, payload(form, ['year']))
      form.reset()
      show('Publication added')
    } catch (e) {
      err(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader
        index="08 / Record"
        title="Profile"
        description="Everything here feeds matching, strategy, and application checklists. Keep the record current."
        actions={completeness && <Tag>{completeness.percentage}% complete</Tag>}
      />

      {completeness && (
        <section className="profile-meter" aria-label="Profile completeness">
          <div className="profile-percent">
            <strong>{completeness.percentage}%</strong>
            <span>Record complete</span>
          </div>
          <div>
            <div className="progress">
              <span style={{ width: `${completeness.percentage}%` }} />
            </div>
            <p style={{ marginTop: 8 }}>
              Missing: {(completeness.missing || []).join(', ') || 'nothing — the record is current.'}
            </p>
          </div>
        </section>
      )}

      <div className="split-2">
        <Panel title="Academic profile" subtitle="Education, GPA, and English test">
          <form onSubmit={saveAcademic} className="form-grid">
            <div className="field">
              <label>Degree level</label>
              <input aria-label="Degree level" name="degree_level" defaultValue={academic.degree_level || ''} placeholder="BSc / MSc" />
            </div>
            <div className="field">
              <label>Field of study</label>
              <input aria-label="Field of study" name="field_of_study" defaultValue={academic.field_of_study || ''} />
            </div>
            <div className="field">
              <label>Previous university</label>
              <input aria-label="Previous university" name="previous_university" defaultValue={academic.previous_university || ''} />
            </div>
            <div className="field">
              <label>GPA</label>
              <input aria-label="GPA" name="gpa" defaultValue={academic.gpa || ''} />
            </div>
            <div className="field">
              <label>Graduation year</label>
              <input aria-label="Graduation year" name="graduation_year" type="number" defaultValue={academic.graduation_year || ''} />
            </div>
            <div className="field">
              <label>English test</label>
              <input aria-label="English test" name="english_test_score" defaultValue={academic.english_test_score || ''} />
            </div>
            <div className="form-actions">
              <button className="primary-button">
                <BookOpen size={18} /> Save academic profile
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Research profile" subtitle="Interests, skills, and goals">
          <form onSubmit={saveResearch} className="form-grid">
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Research interests</label>
              <textarea aria-label="Research interests" name="research_interests" rows={3} defaultValue={research.research_interests || ''} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Skills</label>
              <textarea aria-label="Skills" name="skills" rows={2} defaultValue={research.skills || ''} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Research experience</label>
              <textarea aria-label="Research experience" name="research_experience" rows={2} defaultValue={research.research_experience || ''} />
            </div>
            <div className="field">
              <label>Preferred degree</label>
              <input aria-label="Preferred degree" name="preferred_degree" defaultValue={research.preferred_degree || ''} placeholder="PhD" />
            </div>
            <div className="form-actions">
              <button className="primary-button">
                <Sparkles size={18} /> Save research profile
              </button>
            </div>
          </form>
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="Degrees" subtitle="Formal education history">
          <form onSubmit={addDegree} className="form-grid">
            <div className="field">
              <label>Level</label>
              <input aria-label="Level" name="degree_level" required placeholder="BSc" />
            </div>
            <div className="field">
              <label>Field</label>
              <input aria-label="Field" name="field_of_study" placeholder="Computer Science" />
            </div>
            <div className="field">
              <label>Institution</label>
              <input aria-label="Institution" name="institution" />
            </div>
            <div className="field">
              <label>Start year</label>
              <input aria-label="Start year" name="start_year" type="number" />
            </div>
            <div className="field">
              <label>End year</label>
              <input aria-label="End year" name="end_year" type="number" />
            </div>
            <div className="field">
              <label>GPA</label>
              <input aria-label="GPA" name="gpa" />
            </div>
            <label className="row" style={{ gridColumn: '1 / -1' }}>
              <input name="is_current" type="checkbox" /> Currently studying
            </label>
            <div className="form-actions">
              <button className="secondary-button">
                <Plus size={16} /> Add degree
              </button>
            </div>
          </form>
          {degrees.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>
                  {item.degree_level} {item.field_of_study}
                </strong>
                <p className="muted">
                  {item.institution} • {item.start_year || '—'}–{item.is_current ? 'present' : item.end_year || '—'}
                </p>
              </div>
              <button
                className="ghost-button"
                aria-label={`Delete degree ${item.degree_level}`}
                onClick={() =>
                  discardDegree(token, item.id).catch(err)
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>

        <Panel title="Test scores" subtitle="English and standardised tests">
          <form onSubmit={addScore} className="form-grid">
            <div className="field">
              <label>Test</label>
              <input aria-label="Test" name="test_type" required placeholder="TOEFL / GRE" />
            </div>
            <div className="field">
              <label>Score</label>
              <input aria-label="Score" name="score" placeholder="110" />
            </div>
            <div className="field">
              <label>Date</label>
              <input aria-label="Date" name="test_date" type="date" />
            </div>
            <div className="form-actions">
              <button className="secondary-button">
                <Plus size={16} /> Add score
              </button>
            </div>
          </form>
          {scores.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>
                  {item.test_type}: {item.score}
                </strong>
                <p className="muted">{fmtDate(item.test_date)}</p>
              </div>
              <button className="ghost-button" aria-label={`Delete ${item.test_type} score`} onClick={() => discardScore(token, item.id).catch(err)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>
      </div>

      <div className="split-2">
        <Panel title="Research experience" subtitle="Labs, projects, and internships">
          <form onSubmit={addExperience} className="form-grid">
            <div className="field">
              <label>Title</label>
              <input aria-label="Title" name="title" required placeholder="Research assistant" />
            </div>
            <div className="field">
              <label>Organisation</label>
              <input aria-label="Organisation" name="organization" />
            </div>
            <div className="field">
              <label>Start date</label>
              <input aria-label="Start date" name="start_date" type="date" />
            </div>
            <div className="field">
              <label>End date</label>
              <input aria-label="End date" name="end_date" type="date" />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Description</label>
              <textarea aria-label="Description" name="description" rows={2} />
            </div>
            <label className="row" style={{ gridColumn: '1 / -1' }}>
              <input name="is_current" type="checkbox" /> Current role
            </label>
            <div className="form-actions">
              <button className="secondary-button">
                <Plus size={16} /> Add experience
              </button>
            </div>
          </form>
          {experiences.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">
                  {item.organization} • {fmtDate(item.start_date)} – {item.is_current ? 'present' : fmtDate(item.end_date)}
                </p>
              </div>
              <button className="ghost-button" aria-label={`Delete experience ${item.title}`} onClick={() => discardExperience(token, item.id).catch(err)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>

        <Panel title="Publications" subtitle="Papers, preprints, and posters">
          <form onSubmit={addPublication} className="form-grid">
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Title</label>
              <input aria-label="Title" name="title" required />
            </div>
            <div className="field">
              <label>Venue</label>
              <input aria-label="Venue" name="venue" />
            </div>
            <div className="field">
              <label>Year</label>
              <input aria-label="Year" name="year" type="number" />
            </div>
            <div className="field">
              <label>Status</label>
              <select aria-label="Status" name="status" defaultValue="PUBLISHED">
                <option value="PUBLISHED">{labelFor('PUBLISHED')}</option>
                <option value="UNDER_REVIEW">{labelFor('UNDER_REVIEW')}</option>
                <option value="PREPRINT">{labelFor('PREPRINT')}</option>
              </select>
            </div>
            <div className="field">
              <label>URL</label>
              <input aria-label="URL" name="url" placeholder="https://…" />
            </div>
            <div className="form-actions">
              <button className="secondary-button">
                <Plus size={16} /> Add publication
              </button>
            </div>
          </form>
          {publications.map((item: any) => (
            <div key={item.id} className="list-row">
              <div>
                <strong>{item.title}</strong>
                <p className="muted">
                  {item.venue} • {item.year} • {labelFor(item.status)}
                </p>
              </div>
              <button className="ghost-button" aria-label={`Delete publication ${item.title}`} onClick={() => discardPublication(token, item.id).catch(err)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Panel>
      </div>

      <Panel
        title="CV upload & parsing"
        subtitle="Upload a CV to extract a research profile you can review before applying it."
      >
        <div className="cv-upload">
          <form onSubmit={addCv} className="cv-dropzone">
            <label className="file-drop">
              <span className="cv-drop-icon">
                <FileText size={18} aria-hidden="true" />
              </span>
              <span className="cv-drop-copy">
                <strong>{fileName || 'Choose a CV file'}</strong>
                <span>PDF or DOCX preferred · TXT accepted · up to 10 MB</span>
              </span>
              <input
                name="file"
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                required
                onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name || '')}
              />
            </label>
            <p className="cv-extract">
              <strong>Extracts:</strong> education, research interests, publications,
              methodology and research experience, skills, and test scores. You choose which
              fields to apply to your profile.
            </p>
            <div className="upload-row">
              <input name="version" placeholder="Version (optional)" style={{ flex: '1 1 150px' }} />
              <button className="primary-button" disabled={uploading}>
                <Upload size={16} aria-hidden="true" /> {uploading ? 'Parsing…' : 'Upload & parse'}
              </button>
              <button type="button" className="secondary-button" onClick={uploadSample} disabled={uploading}>
                <FlaskConical size={15} aria-hidden="true" /> Try with a sample CV
              </button>
            </div>
          </form>
          <p className="cv-privacy">
            <ShieldCheck size={14} aria-hidden="true" />
            Your CV is stored in your account and used only to extract this profile and compute
            matches. It is never shared with universities or third parties, and you can delete it
            at any time.
          </p>
        </div>

        {cvs.length === 0 && (
          <p className="muted">No CVs yet. Upload one to prefill your profile.</p>
        )}
        {cvs.map((item: any) => (
          <div key={item.id} className={`cv-card ${selectedCvId === item.id ? 'selected' : ''}`}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>{item.original_filename || item.version || 'CV'}</strong>
                <div className="cv-meta">
                  <span>{fmtDate(item.uploaded_at)}</span>
                  {item.size_bytes ? <span>{formatBytes(item.size_bytes)}</span> : null}
                  {item.version ? <span>{item.version}</span> : null}
                  <Tag>
                    {labelFor(
                      item.parse_status ||
                        (String(item.file_url).startsWith('http') ? 'LINK' : 'STORED'),
                    )}
                  </Tag>
                </div>
              </div>
              <div className="row">
                {item.parse_status === 'PARSED' ? (
                  <>
                    <button className="secondary-button" onClick={() => selectCv(item)}>
                      <Sparkles size={16} /> Review & apply
                    </button>
                    <button
                      className="ghost-button"
                      onClick={() => downloadCv(item)}
                      aria-label={`Download ${item.original_filename || 'CV'}`}
                      title="Download"
                    >
                      <Download size={16} />
                    </button>
                  </>
                ) : (
                  <a
                    className="secondary-button"
                    href={item.file_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open link
                  </a>
                )}
                <button
                  className="ghost-button"
                  onClick={() => removeCv(item.id)}
                  aria-label={`Delete ${item.original_filename || 'CV'}`}
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            {item.parsed_data?.warnings?.length ? (
              <p className="muted" style={{ margin: 0 }}>
                {item.parsed_data.warnings.join(' ')}
              </p>
            ) : null}
          </div>
        ))}

        {selectedCv && selectedCv.parsed_data && (
          <div className="cv-preview">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>Parsed preview</strong>
                <p className="muted" style={{ margin: 0 }}>
                  {selectedCv.parsed_data.full_name || 'Name not detected'}
                  {selectedCv.parsed_data.email ? ` · ${selectedCv.parsed_data.email}` : ''}
                  {selectedCv.parsed_data.graduation_year
                    ? ` · class of ${selectedCv.parsed_data.graduation_year}`
                    : ''}
                </p>
              </div>
              <Tag>{selectedCv.parser_version || 'local parser'}</Tag>
            </div>

            <div className="cv-preview-grid">
              {(selectedCv.parsed_data.education || []).length > 0 && (
                <div className="cv-section">
                  <h4>Education</h4>
                  {(selectedCv.parsed_data.education || []).map((item: any, index: number) => (
                    <p key={`${item.degree_level}-${index}`}>
                      <strong>{item.degree_level}</strong>
                      {item.field_of_study ? ` · ${item.field_of_study}` : ''}
                      {item.institution ? ` · ${item.institution}` : ''}
                      {item.end_year ? ` · ${item.end_year}` : ''}
                    </p>
                  ))}
                </div>
              )}
              {(selectedCv.parsed_data.test_scores || []).length > 0 && (
                <div className="cv-section">
                  <h4>Test scores</h4>
                  <div className="focus-tags">
                    {(selectedCv.parsed_data.test_scores || []).map((item: any, index: number) => (
                      <span key={`${item.test_type}-${index}`} className="focus-tag">
                        {item.test_type} {item.score}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {(selectedCv.parsed_data.skills || []).length > 0 && (
                <div className="cv-section">
                  <h4>Skills</h4>
                  <div className="focus-tags">
                    {(selectedCv.parsed_data.skills || []).map((skill: string) => (
                      <span key={skill} className="focus-tag">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {selectedCv.parsed_data.research_interests && (
                <div className="cv-section">
                  <h4>Research interests</h4>
                  <p>{selectedCv.parsed_data.research_interests}</p>
                </div>
              )}
              {(selectedCv.parsed_data.publications || []).length > 0 && (
                <div className="cv-section">
                  <h4>Publications</h4>
                  {(selectedCv.parsed_data.publications || []).map((item: any, index: number) => (
                    <p key={`${item.title}-${index}`}>
                      {item.title}
                      {item.venue ? ` · ${item.venue}` : ''}
                      {item.year ? ` · ${item.year}` : ''}
                    </p>
                  ))}
                </div>
              )}
              {selectedCv.parsed_data.research_experience && (
                <div className="cv-section">
                  <h4>Research experience</h4>
                  <p>{selectedCv.parsed_data.research_experience}</p>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px' }}>Apply to profile</h4>
              <div className="apply-grid">
                {Object.entries(selectedValues).map(([key, value]) => (
                  <label key={key} className="apply-option">
                    <input
                      type="checkbox"
                      checked={Boolean(applySelection[key])}
                      onChange={(event) =>
                        setApplySelection((current) => ({
                          ...current,
                          [key]: event.currentTarget.checked,
                        }))
                      }
                    />
                    <span>
                      <strong>{CV_FIELD_LABELS[key] || key}</strong>
                      <span className="muted" style={{ display: 'block' }}>
                        {value}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
                <label className="row" style={{ gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={overwrite}
                    onChange={(event) => setOverwrite(event.currentTarget.checked)}
                  />
                  Overwrite existing values
                </label>
                <button className="primary-button" onClick={applyCv} disabled={applying}>
                  <Sparkles size={18} /> {applying ? 'Applying…' : 'Apply selected fields'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Country preferences" subtitle="Used by the matcher">
        <form onSubmit={addPreference} className="row">
          <input name="country_code" required placeholder="US" style={{ width: 90 }} />
          <input name="priority" type="number" placeholder="Priority" style={{ width: 110 }} />
          <button className="secondary-button">
            <Plus size={16} /> Add
          </button>
        </form>
        {preferences.length === 0 && <p className="muted">No preferences yet.</p>}
        {preferences.map((item: any) => (
          <div key={item.id} className="list-row">
            <span>
              {item.country_code} {item.priority ? `• priority ${item.priority}` : ''}
            </span>
            <button className="ghost-button" aria-label={`Delete preference ${item.country_code}`} onClick={() => removePreference(item.id)}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </Panel>
    </div>
  )
}
