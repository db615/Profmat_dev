// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useChecklistsStore } from './store'

vi.mock('../../api/profmat', () => ({
  getChecklists: vi.fn(),
  createChecklist: vi.fn(),
  addChecklistItem: vi.fn(),
  completeChecklistItem: vi.fn(),
  deleteChecklistItem: vi.fn(),
  deleteChecklist: vi.fn(),
  updateChecklist: vi.fn(),
}))

afterEach(() => {
  useChecklistsStore.getState().reset()
  vi.clearAllMocks()
})

it('loads checklists and refreshes after adding a task', async () => {
  vi.mocked(api.getChecklists).mockResolvedValue([
    { id: 'c1', title: 'Application', items: [] },
  ])
  vi.mocked(api.addChecklistItem).mockResolvedValue({ id: 'i1' })

  await useChecklistsStore.getState().load('token')
  vi.mocked(api.getChecklists).mockResolvedValue([
    { id: 'c1', title: 'Application', items: [{ id: 'i1', title: 'Transcript' }] },
  ])
  await useChecklistsStore.getState().addItem('token', 'c1', 'Transcript')

  expect(api.addChecklistItem).toHaveBeenCalledWith('token', 'c1', {
    title: 'Transcript',
  })
  expect(useChecklistsStore.getState().lists[0].items[0].id).toBe('i1')
})

it('updates status in place and removes a whole checklist', async () => {
  useChecklistsStore.setState({
    lists: [
      { id: 'c1', status: 'ACTIVE' },
      { id: 'c2', status: 'ACTIVE' },
    ],
  })
  vi.mocked(api.updateChecklist).mockResolvedValue({ id: 'c1', status: 'COMPLETED' })
  vi.mocked(api.deleteChecklist).mockResolvedValue(undefined)

  await useChecklistsStore.getState().changeStatus('token', 'c1', 'COMPLETED')

  expect(useChecklistsStore.getState().lists[0].status).toBe('COMPLETED')
  expect(useChecklistsStore.getState().lists).toHaveLength(2)

  await useChecklistsStore.getState().removeList('token', 'c1')

  expect(api.deleteChecklist).toHaveBeenCalledWith('token', 'c1')
  expect(useChecklistsStore.getState().lists.map(item => item.id)).toEqual(['c2'])
})
