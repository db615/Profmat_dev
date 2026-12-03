// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../../api/profmat'
import { useMatchesStore } from './store'

vi.mock('../../api/profmat', () => ({
  getProfessorMatches: vi.fn(),
  getUniversityMatches: vi.fn(),
  generateProfessorMatches: vi.fn(),
  generateUniversityMatches: vi.fn(),
}))

afterEach(() => {
  useMatchesStore.getState().reset()
  vi.clearAllMocks()
})

it('loads both match lists and caches them until forced', async () => {
  vi.mocked(api.getProfessorMatches).mockResolvedValue([{ professor_id: 'p1' }])
  vi.mocked(api.getUniversityMatches).mockResolvedValue([{ university_id: 'u1' }])

  await useMatchesStore.getState().load('token')
  await useMatchesStore.getState().load('token')

  expect(api.getProfessorMatches).toHaveBeenCalledTimes(1)
  expect(api.getUniversityMatches).toHaveBeenCalledTimes(1)
  expect(useMatchesStore.getState().professors[0].professor_id).toBe('p1')
  expect(useMatchesStore.getState().universities[0].university_id).toBe('u1')
  expect(useMatchesStore.getState().status).toBe('ready')
})

it('regenerates professor and university matches independently', async () => {
  vi.mocked(api.generateProfessorMatches).mockResolvedValue([{ professor_id: 'p2' }])
  vi.mocked(api.generateUniversityMatches).mockResolvedValue([{ university_id: 'u2' }])

  await useMatchesStore.getState().refreshProfessors('token')
  await useMatchesStore.getState().refreshUniversities('token')

  expect(api.generateProfessorMatches).toHaveBeenCalledWith('token')
  expect(api.generateUniversityMatches).toHaveBeenCalledWith('token')
  expect(useMatchesStore.getState().professors[0].professor_id).toBe('p2')
  expect(useMatchesStore.getState().universities[0].university_id).toBe('u2')
  expect(useMatchesStore.getState().loading).toBe('')
})
