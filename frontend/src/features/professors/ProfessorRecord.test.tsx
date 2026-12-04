// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { ProfessorRecord } from './ProfessorRecord'
import { useProfessorStore } from './store'

vi.mock('../../api/profmat', () => ({
  getProfessorFilters: vi.fn(),
  getProfessor: vi.fn(),
  getProfessorMatchDetails: vi.fn(),
  getProfessorOpportunities: vi.fn(),
  getProfessorResearchInterests: vi.fn(),
  getProfessorPublications: vi.fn(),
  getRelatedProfessors: vi.fn(),
  getSavedProfessors: vi.fn(),
  saveProfessor: vi.fn(),
  deleteSavedProfessor: vi.fn(),
  createOutreach: vi.fn(),
}))

const professor = {
  id: 'p1',
  name: 'Alice Nguyen',
  designation: 'Associate Professor',
  email: 'alice.nguyen@example.edu',
  phone: '+61 3 5550 1000',
  research_areas: 'machine learning, computer vision',
  profile_url: 'https://example.edu/alice',
  department: { id: 'd1', name: 'Computing and Information Systems' },
  university: {
    id: 'u1',
    name: 'University of Melbourne',
    country_code: 'AU',
    ranking: 'QS #13',
    website: 'https://www.unimelb.edu.au',
    description: "Australia's leading research university.",
  },
}

afterEach(() => {
  cleanup()
  useProfessorStore.getState().reset()
  vi.clearAllMocks()
})

it('renders contact, university, research, and teaching details', async () => {
  vi.mocked(api.getProfessorFilters).mockResolvedValue({
    countries: [{ country_code: 'AU', name: 'Australia' }],
    universities: [],
  })
  vi.mocked(api.getSavedProfessors).mockResolvedValue([])
  vi.mocked(api.getProfessor).mockResolvedValue(professor)
  vi.mocked(api.getProfessorMatchDetails).mockResolvedValue({
    match_score: 0.72,
    explanation: 'Matched on machine learning and preferred country (AU).',
  })
  vi.mocked(api.getProfessorOpportunities).mockResolvedValue({
    funding: [{ id: 'f1', title: 'Graduate Research Scholarship', amount: 'Full tuition' }],
    programs: [
      { id: 'c1', name: 'Doctor of Philosophy', degree_level: 'PhD', field_of_study: 'Computing' },
    ],
  })
  vi.mocked(api.getProfessorResearchInterests).mockResolvedValue([
    'machine learning',
    'computer vision',
  ])
  vi.mocked(api.getProfessorPublications).mockResolvedValue([])
  vi.mocked(api.getRelatedProfessors).mockResolvedValue([{ id: 'p2', name: 'Noah Silva' }])

  render(
    <MemoryRouter initialEntries={['/professors/p1']}>
      <ProfessorRecord professorId="p1" />
    </MemoryRouter>,
  )

  expect(await screen.findByRole('heading', { level: 1, name: 'Alice Nguyen' })).toBeTruthy()
  expect(screen.getByText('Australia')).toBeTruthy()
  expect(screen.getByText('QS #13')).toBeTruthy()
  expect(screen.getAllByText('Computing and Information Systems').length).toBeGreaterThan(0)
  expect(screen.getByText('computer vision')).toBeTruthy()
  expect(screen.getByText('No publications recorded.')).toBeTruthy()
  expect(screen.getByText('Doctor of Philosophy')).toBeTruthy()
  expect(screen.getByText('Graduate Research Scholarship')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'alice.nguyen@example.edu' }).getAttribute('href')).toBe(
    'mailto:alice.nguyen@example.edu',
  )
  expect(screen.getByRole('link', { name: '+61 3 5550 1000' }).getAttribute('href')).toBe(
    'tel:+61355501000',
  )
})

