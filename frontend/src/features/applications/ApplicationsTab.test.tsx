// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { ApplicationsTab } from './ApplicationsTab'
import { ConfirmProvider } from '../../components/feedback/ConfirmProvider'
import * as api from '../../api/profmat'
import { useApplicationsStore } from './store'

vi.mock('../../api/profmat', () => ({
  getApplications: vi.fn(),
  getUniversities: vi.fn(),
  getPrograms: vi.fn(),
  createApplication: vi.fn(),
  getApplicationNotes: vi.fn(),
  getApplicationDocuments: vi.fn(),
  getApplicationHistory: vi.fn(),
  getApplicationChecklist: vi.fn(),
}))

afterEach(() => {
  cleanup()
  useApplicationsStore.getState().reset()
  vi.clearAllMocks()
})

it('renders applications as dossiers with humanised stages', async () => {
  vi.mocked(api.getUniversities).mockResolvedValue([])
  vi.mocked(api.getApplications).mockResolvedValue([
    {
      id: 'application-1',
      university_id: 'university-1',
      course_program_id: 'program-1',
      stage: 'PREPARING_DOCUMENTS',
      deadline: '2026-08-15',
      application_reference: null,
    },
  ])

  render(
    <MemoryRouter initialEntries={['/applications']}>
      <ConfirmProvider>
        <ApplicationsTab />
      </ConfirmProvider>
    </MemoryRouter>,
  )

  expect((await screen.findAllByText(/Preparing documents/)).length).toBeGreaterThan(0)
  expect(screen.getByText('Application / Preparing documents')).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/PREPARING_DOCUMENTS/)
  expect(screen.getByText('1 active')).toBeTruthy()
})

it('shows a quiet empty state instead of an empty ledger', async () => {
  vi.mocked(api.getUniversities).mockResolvedValue([])
  vi.mocked(api.getApplications).mockResolvedValue([])

  render(
    <MemoryRouter initialEntries={['/applications']}>
      <ConfirmProvider>
        <ApplicationsTab />
      </ConfirmProvider>
    </MemoryRouter>,
  )

  expect(await screen.findByText(/No applications yet/)).toBeTruthy()
  expect(screen.getByText('0 active')).toBeTruthy()
})
