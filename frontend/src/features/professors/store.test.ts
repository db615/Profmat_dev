// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useProfessorStore } from './store'

vi.mock('../../api/profmat', () => ({
  getProfessorFilters: vi.fn(),
  searchProfessors: vi.fn(),
  getProfessor: vi.fn(),
  getProfessorMatchDetails: vi.fn(),
  getProfessorOpportunities: vi.fn(),
  getProfessorResearchInterests: vi.fn(),
  getProfessorPublications: vi.fn(),
  getRelatedProfessors: vi.fn(),
  getSavedProfessors: vi.fn(),
  saveProfessor: vi.fn(),
  deleteSavedProfessor: vi.fn(),
}))

afterEach(() => {
  useProfessorStore.getState().reset()
  vi.clearAllMocks()
})

it('loads filters and searches professors', async () => {
  vi.mocked(api.getProfessorFilters).mockResolvedValue({
    countries: [{ country_code: 'US', name: 'United States' }],
    universities: [{ id: 'u1', name: 'MIT' }],
  })
  vi.mocked(api.searchProfessors).mockResolvedValue({
    items: [{ id: 'p1' }],
    total: 1,
    limit: 50,
    offset: 0,
  })

  await useProfessorStore.getState().loadFilters()
  await useProfessorStore.getState().fetchList()

  const state = useProfessorStore.getState()
  expect(state.filters.countries).toHaveLength(1)
  expect(state.filters.universities).toHaveLength(1)
  expect(state.items[0].id).toBe('p1')
  expect(state.total).toBe(1)
  expect(api.searchProfessors).toHaveBeenCalledWith({
    q: '',
    country_code: '',
    university_id: '',
    limit: 50,
  })
})

it('trims the submitted query and forwards the filters', async () => {
  vi.mocked(api.searchProfessors).mockResolvedValue({
    items: [],
    total: 0,
    limit: 50,
    offset: 0,
  })

  useProfessorStore.getState().setQ('  machine learning  ')
  useProfessorStore.getState().setCountry('US')
  useProfessorStore.getState().setUniversity('u1')
  useProfessorStore.getState().submitQuery()
  await useProfessorStore.getState().fetchList()

  expect(api.searchProfessors).toHaveBeenCalledWith({
    q: 'machine learning',
    country_code: 'US',
    university_id: 'u1',
    limit: 50,
  })
})

it('loads a professor dossier with match, opportunities, and related records', async () => {
  vi.mocked(api.getProfessor).mockResolvedValue({ id: 'p1', name: 'Ada' })
  vi.mocked(api.getProfessorMatchDetails).mockResolvedValue({
    match_score: 88,
    explanation: 'Strong fit',
  })
  vi.mocked(api.getProfessorOpportunities).mockResolvedValue({
    funding: [{ id: 'f1' }],
    programs: [],
  })
  vi.mocked(api.getProfessorResearchInterests).mockResolvedValue([
    'machine learning',
    'computer vision',
  ])
  vi.mocked(api.getProfessorPublications).mockResolvedValue([
    { title: 'A paper', venue: 'NeurIPS', year: 2025, url: null },
  ])
  vi.mocked(api.getRelatedProfessors).mockResolvedValue([{ id: 'p2' }])

  await useProfessorStore.getState().loadDetail('p1', 'token')

  const state = useProfessorStore.getState()
  expect(state.detail).toEqual({ id: 'p1', name: 'Ada' })
  expect(state.match.match_score).toBe(88)
  expect(state.opportunities.funding).toHaveLength(1)
  expect(state.interests).toEqual(['machine learning', 'computer vision'])
  expect(state.publications[0].title).toBe('A paper')
  expect(state.related[0].id).toBe('p2')
  expect(state.detailStatus).toBe('ready')
})

it('clears the dossier when no professor is selected', async () => {
  useProfessorStore.setState({
    detail: { id: 'p1' },
    match: { match_score: 90 },
    related: [{ id: 'p2' }],
  })

  await useProfessorStore.getState().loadDetail('', 'token')

  const state = useProfessorStore.getState()
  expect(state.detail).toBeNull()
  expect(state.match).toBeNull()
  expect(state.related).toEqual([])
  expect(state.opportunities).toEqual({ funding: [], programs: [] })
})

it('saves and removes a shortlisted professor', async () => {
  vi.mocked(api.saveProfessor).mockResolvedValue({ id: 's1' })
  vi.mocked(api.getSavedProfessors).mockResolvedValueOnce([
    { id: 's1', professor_id: 'p1' },
  ])

  await useProfessorStore.getState().save('token', 'p1')

  expect(api.saveProfessor).toHaveBeenCalledWith('token', { professor_id: 'p1' })
  expect(useProfessorStore.getState().saved).toHaveLength(1)

  vi.mocked(api.deleteSavedProfessor).mockResolvedValue(undefined)
  vi.mocked(api.getSavedProfessors).mockResolvedValueOnce([])
  await useProfessorStore.getState().unsave('token', 's1')

  expect(api.deleteSavedProfessor).toHaveBeenCalledWith('token', 's1')
  expect(useProfessorStore.getState().saved).toEqual([])
})

it('keeps the latest search result when responses arrive out of order', async () => {
  let resolveFirst!: (value: any) => void
  let resolveSecond!: (value: any) => void
  const first = new Promise(resolve => {
    resolveFirst = resolve
  })
  const second = new Promise(resolve => {
    resolveSecond = resolve
  })
  vi.mocked(api.searchProfessors)
    .mockReturnValueOnce(first as any)
    .mockReturnValueOnce(second as any)

  useProfessorStore.getState().setQ('first')
  useProfessorStore.getState().submitQuery()
  const firstRequest = useProfessorStore.getState().fetchList()

  useProfessorStore.getState().setQ('second')
  useProfessorStore.getState().submitQuery()
  const secondRequest = useProfessorStore.getState().fetchList()

  resolveSecond({ items: [{ id: 'second' }], total: 1, limit: 50, offset: 0 })
  await secondRequest
  resolveFirst({ items: [{ id: 'first' }], total: 1, limit: 50, offset: 0 })
  await firstRequest

  expect(useProfessorStore.getState().items[0].id).toBe('second')
})
