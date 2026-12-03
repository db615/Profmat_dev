// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useStrategyStore } from './store'

vi.mock('../../api/profmat', () => ({
  getStrategies: vi.fn(),
  generateStrategies: vi.fn(),
  updateRecommendation: vi.fn(),
}))

afterEach(() => {
  useStrategyStore.getState().reset()
  vi.clearAllMocks()
})

it('loads existing strategies and generates a new plan', async () => {
  vi.mocked(api.getStrategies).mockResolvedValue([{ id: 's1', strategy: 'Old' }])
  vi.mocked(api.generateStrategies).mockResolvedValue([{ id: 's2', strategy: 'New' }])

  await useStrategyStore.getState().load('token')
  expect(useStrategyStore.getState().strategies[0].id).toBe('s1')

  const generated = await useStrategyStore.getState().generate('token')

  expect(api.generateStrategies).toHaveBeenCalledWith('token')
  expect(generated[0].id).toBe('s2')
  expect(useStrategyStore.getState().strategies[0].id).toBe('s2')
  expect(useStrategyStore.getState().loading).toBe(false)
})

it('patches a recommendation status after acting on it', async () => {
  useStrategyStore.setState({
    strategies: [
      {
        id: 's1',
        recommendations: [
          { id: 'r1', status: 'PENDING' },
          { id: 'r2', status: 'PENDING' },
        ],
      },
    ],
  })
  vi.mocked(api.updateRecommendation).mockResolvedValue({ id: 'r1', status: 'ACCEPTED' })

  await useStrategyStore.getState().act('token', 'r1', 'ACCEPTED')

  expect(api.updateRecommendation).toHaveBeenCalledWith('token', 'r1', {
    status: 'ACCEPTED',
  })
  expect(useStrategyStore.getState().strategies[0].recommendations[0].status).toBe(
    'ACCEPTED',
  )
  expect(useStrategyStore.getState().strategies[0].recommendations[1].status).toBe(
    'PENDING',
  )
})
