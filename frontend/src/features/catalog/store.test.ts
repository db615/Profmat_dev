// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useCatalogStore } from './store'

vi.mock('../../api/profmat', () => ({
  getHome: vi.fn(),
  getHomeSummary: vi.fn(),
  getCountries: vi.fn(),
  getUniversities: vi.fn(),
  getUniversity: vi.fn(),
  getPrograms: vi.fn(),
  getUniversityProfessors: vi.fn(),
  getFunding: vi.fn(),
  getVisas: vi.fn(),
}))

afterEach(() => {
  useCatalogStore.getState().reset()
  vi.clearAllMocks()
})

it('loads the home desk, countries, and universities scoped to the country', async () => {
  vi.mocked(api.getHome).mockResolvedValue({ next_deadline: '2026-08-15' })
  vi.mocked(api.getHomeSummary).mockResolvedValue({ active_applications: 2 })
  vi.mocked(api.getCountries).mockResolvedValue([{ country_code: 'US', name: 'United States' }])
  vi.mocked(api.getUniversities).mockResolvedValue([{ id: 'u1', name: 'MIT' }])

  await useCatalogStore.getState().loadHome()
  await useCatalogStore.getState().loadCountries()
  await useCatalogStore.getState().loadUniversities()

  expect(useCatalogStore.getState().home.next_deadline).toBe('2026-08-15')
  expect(useCatalogStore.getState().summary.active_applications).toBe(2)
  expect(useCatalogStore.getState().countries).toHaveLength(1)
  expect(useCatalogStore.getState().universities[0].id).toBe('u1')
  expect(api.getUniversities).toHaveBeenCalledWith({ country_code: '' })

  useCatalogStore.getState().setCountry('US')
  await useCatalogStore.getState().loadUniversities()
  await useCatalogStore.getState().loadUniversities()

  expect(api.getUniversities).toHaveBeenLastCalledWith({ country_code: 'US' })
  expect(api.getUniversities).toHaveBeenCalledTimes(2)
})

it('loads a university dossier and caches visa records per country', async () => {
  vi.mocked(api.getUniversity).mockResolvedValue({ id: 'u1', name: 'MIT' })
  vi.mocked(api.getPrograms).mockResolvedValue([{ id: 'p1' }])
  vi.mocked(api.getUniversityProfessors).mockResolvedValue([{ id: 'prof1' }])
  vi.mocked(api.getFunding).mockResolvedValue([{ id: 'f1' }])
  vi.mocked(api.getVisas).mockResolvedValue([{ id: 'v1', visa_type: 'Student' }])

  useCatalogStore.getState().setSelectedUniversityId('u1')
  await useCatalogStore.getState().loadUniversityDetail('u1')

  const detail = useCatalogStore.getState()
  expect(detail.university.name).toBe('MIT')
  expect(detail.programs[0].id).toBe('p1')
  expect(detail.professors[0].id).toBe('prof1')
  expect(detail.funding[0].id).toBe('f1')
  expect(detail.detailStatus).toBe('ready')

  await useCatalogStore.getState().loadVisas('US')
  await useCatalogStore.getState().loadVisas('US')

  expect(api.getVisas).toHaveBeenCalledWith('US')
  expect(api.getVisas).toHaveBeenCalledTimes(1)
  expect(useCatalogStore.getState().visas.US[0].visa_type).toBe('Student')
  expect(useCatalogStore.getState().visaStatus.US).toBe('ready')
})
