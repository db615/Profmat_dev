// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CatalogPanel } from './CatalogPanel'
import { ConfirmProvider } from '../../components/feedback/ConfirmProvider'
import * as adminApi from './adminApi'

vi.mock('./adminApi', () => ({
  getCountries: vi.fn(),
  createCountry: vi.fn(),
  updateCountry: vi.fn(),
  deleteCountry: vi.fn(),
  getUniversities: vi.fn(),
  createUniversity: vi.fn(),
  updateUniversity: vi.fn(),
  deleteUniversity: vi.fn(),
  getDepartments: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
  getPrograms: vi.fn(),
  createProgram: vi.fn(),
  updateProgram: vi.fn(),
  deleteProgram: vi.fn(),
  getFunding: vi.fn(),
  createFunding: vi.fn(),
  updateFunding: vi.fn(),
  deleteFunding: vi.fn(),
  getVisas: vi.fn(),
  createVisa: vi.fn(),
  updateVisa: vi.fn(),
  deleteVisa: vi.fn(),
  getPublications: vi.fn(),
  createPublication: vi.fn(),
  updatePublication: vi.fn(),
  deletePublication: vi.fn(),
  getResearchInterests: vi.fn(),
  createResearchInterest: vi.fn(),
  deleteResearchInterest: vi.fn(),
  getProfessors: vi.fn(),
}))

const page = <T,>(items: T[]) => ({
  items,
  total: items.length,
  limit: 200,
  offset: 0,
})

const show = vi.fn()
const err = vi.fn()

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function mockCatalog() {
  vi.mocked(adminApi.getCountries).mockResolvedValue(
    page([
      {
        country_code: 'US',
        name: 'United States',
        study_information: null,
        living_cost: null,
      },
    ]),
  )
  vi.mocked(adminApi.getUniversities).mockResolvedValue(page([]))
  vi.mocked(adminApi.getDepartments).mockResolvedValue(page([]))
  vi.mocked(adminApi.getPrograms).mockResolvedValue(page([]))
  vi.mocked(adminApi.getFunding).mockResolvedValue(page([]))
  vi.mocked(adminApi.getVisas).mockResolvedValue(page([]))
  vi.mocked(adminApi.getProfessors).mockResolvedValue(
    page([
      {
        id: 'prof1',
        name: 'Ada Lovelace',
        university_id: 'u1',
        university: { id: 'u1', name: 'MIT', country_code: 'US' },
        department_id: null,
        email: null,
        phone: null,
        designation: null,
        research_areas: null,
        profile_url: null,
        department: null,
        is_verified: false,
        is_visible: true,
        archived_at: null,
      },
    ]),
  )
  vi.mocked(adminApi.getPublications).mockResolvedValue([])
  vi.mocked(adminApi.getResearchInterests).mockResolvedValue([])
}

it('renders the catalog panels and creates a country', async () => {
  mockCatalog()
  vi.mocked(adminApi.createCountry).mockResolvedValue({
    country_code: 'CA',
    name: 'Canada',
    study_information: null,
    living_cost: null,
  })

  render(
    <ConfirmProvider>
      <CatalogPanel token="token" show={show} err={err} />
    </ConfirmProvider>,
  )

  expect(await screen.findByText('United States')).toBeTruthy()
  expect(screen.getByText('Programmes')).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Country code'), {
    target: { value: 'CA' },
  })
  fireEvent.change(screen.getByLabelText('Country name'), {
    target: { value: 'Canada' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Add country' }))

  await waitFor(() =>
    expect(adminApi.createCountry).toHaveBeenCalledWith('token', {
      country_code: 'CA',
      name: 'Canada',
      living_cost: null,
      study_information: null,
    }),
  )
  expect(show).toHaveBeenCalledWith('Country created.')
})

it('loads publications for the selected professor', async () => {
  mockCatalog()
  vi.mocked(adminApi.getPublications).mockResolvedValue([
    {
      id: 'pub1',
      professor_id: 'prof1',
      title: 'Notes on the Analytical Engine',
      venue: 'Scientific Memoirs',
      year: 1843,
      url: null,
      doi: null,
      status: 'Published',
    },
  ])

  render(
    <ConfirmProvider>
      <CatalogPanel token="token" show={show} err={err} />
    </ConfirmProvider>,
  )

  expect(await screen.findByText('Notes on the Analytical Engine')).toBeTruthy()
  expect(adminApi.getPublications).toHaveBeenCalledWith('token', 'prof1')
})
