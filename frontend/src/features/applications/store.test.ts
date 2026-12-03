// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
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
  updateApplicationStage: vi.fn(),
  archiveApplication: vi.fn(),
  addApplicationNote: vi.fn(),
  deleteApplicationNote: vi.fn(),
  addApplicationDocument: vi.fn(),
  deleteApplicationDocument: vi.fn(),
  createChecklist: vi.fn(),
  completeChecklistItem: vi.fn(),
}))

afterEach(() => {
  useApplicationsStore.getState().reset()
  vi.clearAllMocks()
})

it('loads applications and the university program catalogue', async () => {
  vi.mocked(api.getApplications).mockResolvedValue([{ id: 'a1', stage: 'SAVED' }])
  vi.mocked(api.getUniversities).mockResolvedValue([{ id: 'u1' }])
  vi.mocked(api.getPrograms).mockResolvedValue([{ id: 'p1' }])

  await useApplicationsStore.getState().load('token')

  expect(api.getApplications).toHaveBeenCalledWith('token')
  expect(api.getPrograms).toHaveBeenCalledWith('u1')
  expect(useApplicationsStore.getState().applications[0].id).toBe('a1')
  expect(useApplicationsStore.getState().programsByUniversity.u1[0].id).toBe('p1')
  expect(useApplicationsStore.getState().applicationsStatus).toBe('ready')
  expect(useApplicationsStore.getState().catalogStatus).toBe('ready')
})

it('loads dossier details and updates the stage across the list', async () => {
  useApplicationsStore.setState({ applications: [{ id: 'a1', stage: 'SAVED' }] })
  vi.mocked(api.getApplicationNotes).mockResolvedValue([{ id: 'n1' }])
  vi.mocked(api.getApplicationDocuments).mockResolvedValue([{ id: 'd1' }])
  vi.mocked(api.getApplicationHistory).mockResolvedValue([{ id: 'h1' }])
  vi.mocked(api.getApplicationChecklist).mockResolvedValue([{ id: 'c1' }])
  vi.mocked(api.updateApplicationStage).mockResolvedValue({ id: 'a1', stage: 'SUBMITTED' })

  await useApplicationsStore.getState().loadDetails('token', 'a1')
  await useApplicationsStore.getState().updateStage('token', 'a1', 'SUBMITTED')

  const state = useApplicationsStore.getState()
  expect(state.details.a1.notes[0].id).toBe('n1')
  expect(state.details.a1.documents[0].id).toBe('d1')
  expect(state.details.a1.history[0].id).toBe('h1')
  expect(state.details.a1.checklists[0].id).toBe('c1')
  expect(state.applications[0].stage).toBe('SUBMITTED')
  expect(api.updateApplicationStage).toHaveBeenCalledWith('token', 'a1', {
    stage: 'SUBMITTED',
  })
})

it('creates an application and refreshes the ledger', async () => {
  vi.mocked(api.createApplication).mockResolvedValue({ id: 'a2' })
  vi.mocked(api.getApplications).mockResolvedValue([{ id: 'a2', stage: 'SAVED' }])

  const created = await useApplicationsStore.getState().create('token', {
    university_id: 'u1',
    course_program_id: 'p1',
    stage: 'SAVED',
  })

  expect(api.createApplication).toHaveBeenCalledWith('token', {
    university_id: 'u1',
    course_program_id: 'p1',
    stage: 'SAVED',
  })
  expect(created.id).toBe('a2')
  expect(useApplicationsStore.getState().applications[0].id).toBe('a2')
})
