// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useProfileStore } from './store'

vi.mock('../../api/profmat', () => ({
  getAcademicProfile: vi.fn(),
  getResearchProfile: vi.fn(),
  getCVs: vi.fn(),
  getPreferences: vi.fn(),
  getCompleteness: vi.fn(),
  getDegrees: vi.fn(),
  getTestScores: vi.fn(),
  getExperiences: vi.fn(),
  getPublications: vi.fn(),
  saveAcademicProfile: vi.fn(),
  saveResearchProfile: vi.fn(),
  uploadCV: vi.fn(),
  deleteCV: vi.fn(),
  applyCV: vi.fn(),
  addPreference: vi.fn(),
  deletePreference: vi.fn(),
  addDegree: vi.fn(),
  deleteDegree: vi.fn(),
  addTestScore: vi.fn(),
  deleteTestScore: vi.fn(),
  addExperience: vi.fn(),
  deleteExperience: vi.fn(),
  addPublication: vi.fn(),
  deletePublication: vi.fn(),
}))

afterEach(() => {
  useProfileStore.getState().reset()
  vi.clearAllMocks()
})

it('loads the profile record and normalises missing profiles', async () => {
  vi.mocked(api.getAcademicProfile).mockResolvedValue(null)
  vi.mocked(api.getResearchProfile).mockResolvedValue({ research_interests: 'ML' })
  vi.mocked(api.getCVs).mockResolvedValue([{ id: 'cv1' }])
  vi.mocked(api.getPreferences).mockResolvedValue([{ id: 'pref1', country_code: 'US' }])
  vi.mocked(api.getCompleteness).mockResolvedValue({ percentage: 50, missing: ['cv'] })
  vi.mocked(api.getDegrees).mockResolvedValue([{ id: 'd1' }])
  vi.mocked(api.getTestScores).mockResolvedValue([{ id: 's1' }])
  vi.mocked(api.getExperiences).mockResolvedValue([{ id: 'e1' }])
  vi.mocked(api.getPublications).mockResolvedValue([{ id: 'p1' }])

  await useProfileStore.getState().load('token')

  const state = useProfileStore.getState()
  expect(state.academic).toEqual({})
  expect(state.research.research_interests).toBe('ML')
  expect(state.cvs).toHaveLength(1)
  expect(state.preferences).toHaveLength(1)
  expect(state.degrees[0].id).toBe('d1')
  expect(state.scores[0].id).toBe('s1')
  expect(state.experiences[0].id).toBe('e1')
  expect(state.publications[0].id).toBe('p1')
  expect(state.completeness.percentage).toBe(50)
  expect(state.loaded).toBe(true)
  expect(state.status).toBe('ready')
})

it('updates the academic profile and refreshes completeness', async () => {
  vi.mocked(api.saveAcademicProfile).mockResolvedValue({
    degree_level: 'MSc',
    field_of_study: 'CS',
  })
  vi.mocked(api.getCompleteness).mockResolvedValue({ percentage: 67 })

  await useProfileStore.getState().saveAcademic('token', { degree_level: 'MSc' })

  expect(api.saveAcademicProfile).toHaveBeenCalledWith('token', { degree_level: 'MSc' })
  expect(useProfileStore.getState().academic).toEqual({
    degree_level: 'MSc',
    field_of_study: 'CS',
  })
  expect(useProfileStore.getState().completeness.percentage).toBe(67)
})

it('keeps degrees sorted and removes them on delete', async () => {
  useProfileStore.setState({
    degrees: [{ id: 'd2', start_year: 2024, degree_level: 'MSc' }],
  })
  vi.mocked(api.addDegree).mockResolvedValue({
    id: 'd1',
    start_year: 2020,
    degree_level: 'BSc',
  })
  vi.mocked(api.getCompleteness).mockResolvedValue({ percentage: 67 })

  await useProfileStore.getState().addDegree('token', {
    start_year: 2020,
    degree_level: 'BSc',
  })

  expect(useProfileStore.getState().degrees.map(item => item.id)).toEqual(['d1', 'd2'])

  vi.mocked(api.deleteDegree).mockResolvedValue(undefined)
  await useProfileStore.getState().deleteDegree('token', 'd1')

  expect(useProfileStore.getState().degrees.map(item => item.id)).toEqual(['d2'])
})

it('prepends an uploaded CV and removes it', async () => {
  useProfileStore.setState({ cvs: [{ id: 'old' }] })
  const file = new File(['cv'], 'cv.txt', { type: 'text/plain' })
  vi.mocked(api.uploadCV).mockResolvedValue({
    id: 'new',
    original_filename: 'cv.txt',
  })
  vi.mocked(api.getCompleteness).mockResolvedValue({ percentage: 33 })

  const created = await useProfileStore.getState().uploadCv('token', file, 'v2')

  expect(api.uploadCV).toHaveBeenCalledWith('token', file, 'v2')
  expect(created.id).toBe('new')
  expect(useProfileStore.getState().cvs.map(item => item.id)).toEqual(['new', 'old'])

  vi.mocked(api.deleteCV).mockResolvedValue(undefined)
  await useProfileStore.getState().deleteCv('token', 'new')

  expect(useProfileStore.getState().cvs.map(item => item.id)).toEqual(['old'])
})

it('applies parsed CV fields and reloads the profile', async () => {
  vi.mocked(api.applyCV).mockResolvedValue({
    applied: ['degree_level'],
    skipped: [],
    completeness: { percentage: 80 },
  })
  vi.mocked(api.getAcademicProfile).mockResolvedValue({ degree_level: 'MSc' })
  vi.mocked(api.getResearchProfile).mockResolvedValue({ research_interests: 'ML' })
  vi.mocked(api.getCVs).mockResolvedValue([])
  vi.mocked(api.getPreferences).mockResolvedValue([])
  vi.mocked(api.getCompleteness).mockResolvedValue({ percentage: 80 })
  vi.mocked(api.getDegrees).mockResolvedValue([])
  vi.mocked(api.getTestScores).mockResolvedValue([])
  vi.mocked(api.getExperiences).mockResolvedValue([])
  vi.mocked(api.getPublications).mockResolvedValue([])

  const result = await useProfileStore.getState().applyCv('token', 'cv1', {
    fields: ['degree_level'],
  })

  expect(api.applyCV).toHaveBeenCalledWith('token', 'cv1', {
    fields: ['degree_level'],
  })
  expect(result.completeness.percentage).toBe(80)
  expect(useProfileStore.getState().academic).toEqual({ degree_level: 'MSc' })
  expect(useProfileStore.getState().completeness.percentage).toBe(80)
})
