// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useOutreachStore } from './store'

vi.mock('../../api/profmat', () => ({
  getOutreach: vi.fn(),
  searchProfessors: vi.fn(),
  createOutreach: vi.fn(),
  getOutreachEmails: vi.fn(),
  getOutreachHistory: vi.fn(),
  getOutreachChecklist: vi.fn(),
  updateOutreachStage: vi.fn(),
  deleteOutreach: vi.fn(),
  addOutreachEmail: vi.fn(),
  deleteOutreachEmail: vi.fn(),
  createChecklist: vi.fn(),
  completeChecklistItem: vi.fn(),
}))

afterEach(() => {
  useOutreachStore.getState().reset()
  vi.clearAllMocks()
})

it('loads outreach threads and the professor picker', async () => {
  vi.mocked(api.getOutreach).mockResolvedValue([{ id: 't1', purpose: 'PhD' }])
  vi.mocked(api.searchProfessors).mockResolvedValue({
    items: [{ id: 'p1', name: 'Ada' }],
    total: 1,
    limit: 100,
    offset: 0,
  })

  await useOutreachStore.getState().load('token')
  await useOutreachStore.getState().load('token')

  expect(api.getOutreach).toHaveBeenCalledTimes(1)
  expect(api.searchProfessors).toHaveBeenCalledTimes(1)
  expect(api.searchProfessors).toHaveBeenCalledWith({ limit: 100 })
  expect(useOutreachStore.getState().threads[0].id).toBe('t1')
  expect(useOutreachStore.getState().professors[0].name).toBe('Ada')
})

it('loads thread details, updates the stage, and removes the thread cleanly', async () => {
  useOutreachStore.setState({
    threads: [{ id: 't1', stage: 'DRAFTED' }],
  })
  vi.mocked(api.getOutreachEmails).mockResolvedValue([{ id: 'e1' }])
  vi.mocked(api.getOutreachHistory).mockResolvedValue([{ id: 'h1' }])
  vi.mocked(api.getOutreachChecklist).mockResolvedValue([{ id: 'c1' }])
  vi.mocked(api.updateOutreachStage).mockResolvedValue({ id: 't1', stage: 'SENT' })
  vi.mocked(api.deleteOutreach).mockResolvedValue(undefined)

  await useOutreachStore.getState().loadDetails('token', 't1')
  await useOutreachStore.getState().updateStage('token', 't1', 'SENT')

  expect(useOutreachStore.getState().details.t1.emails[0].id).toBe('e1')
  expect(useOutreachStore.getState().details.t1.history[0].id).toBe('h1')
  expect(useOutreachStore.getState().details.t1.checklists[0].id).toBe('c1')
  expect(useOutreachStore.getState().threads[0].stage).toBe('SENT')

  await useOutreachStore.getState().remove('token', 't1')

  expect(api.deleteOutreach).toHaveBeenCalledWith('token', 't1')
  expect(useOutreachStore.getState().threads).toEqual([])
  expect(useOutreachStore.getState().details.t1).toBeUndefined()
})

it('creates an outreach thread and refreshes the list', async () => {
  vi.mocked(api.createOutreach).mockResolvedValue({ id: 't2' })
  vi.mocked(api.getOutreach).mockResolvedValue([{ id: 't2', purpose: 'PhD' }])

  const created = await useOutreachStore.getState().create('token', {
    professor_id: 'p1',
    purpose: 'PhD',
  })

  expect(api.createOutreach).toHaveBeenCalledWith('token', {
    professor_id: 'p1',
    purpose: 'PhD',
  })
  expect(created.id).toBe('t2')
  expect(useOutreachStore.getState().threads[0].id).toBe('t2')
})
