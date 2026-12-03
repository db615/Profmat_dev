import { create } from 'zustand'
import * as api from '../../api/profmat'
import type { LoadStatus } from '../../app/asyncState'
import { messageFor } from '../../app/asyncState'

type MatchesState = {
  professors: any[]
  professorsLoaded: boolean
  universities: any[]
  universitiesLoaded: boolean
  status: LoadStatus
  error: string
  loading: '' | 'professors' | 'universities'
  loadProfessors: (token: string, force?: boolean) => Promise<void>
  loadUniversities: (token: string, force?: boolean) => Promise<void>
  load: (token: string, force?: boolean) => Promise<void>
  refreshProfessors: (token: string) => Promise<void>
  refreshUniversities: (token: string) => Promise<void>
  reset: () => void
}

const initialData = () => ({
  professors: [],
  professorsLoaded: false,
  universities: [],
  universitiesLoaded: false,
  status: 'idle' as LoadStatus,
  error: '',
  loading: '' as '' | 'professors' | 'universities',
})

export const useMatchesStore = create<MatchesState>((set, get) => ({
  ...initialData(),

  loadProfessors: async (token, force) => {
    if (!force && get().professorsLoaded) return
    set({ status: 'loading', error: '' })
    try {
      set({
        professors: await api.getProfessorMatches(token),
        professorsLoaded: true,
        status: 'ready',
        error: '',
      })
    } catch (failure) {
      set({
        status: 'error',
        error: messageFor(failure),
        professorsLoaded: false,
      })
      throw failure
    }
  },

  loadUniversities: async (token, force) => {
    if (!force && get().universitiesLoaded) return
    set({ status: 'loading', error: '' })
    try {
      set({
        universities: await api.getUniversityMatches(token),
        universitiesLoaded: true,
        status: 'ready',
        error: '',
      })
    } catch (failure) {
      set({
        status: 'error',
        error: messageFor(failure),
        universitiesLoaded: false,
      })
      throw failure
    }
  },

  load: async (token, force) => {
    const results = await Promise.allSettled([
      get().loadProfessors(token, force),
      get().loadUniversities(token, force),
    ])
    const failure = results.find(result => result.status === 'rejected')
    if (failure && failure.status === 'rejected') throw failure.reason
  },

  refreshProfessors: async token => {
    set({ loading: 'professors' })
    try {
      const professors = await api.generateProfessorMatches(token)
      set({
        professors: professors ?? [],
        professorsLoaded: true,
        status: 'ready',
        error: '',
      })
    } finally {
      set({ loading: '' })
    }
  },

  refreshUniversities: async token => {
    set({ loading: 'universities' })
    try {
      const universities = await api.generateUniversityMatches(token)
      set({
        universities: universities ?? [],
        universitiesLoaded: true,
        status: 'ready',
        error: '',
      })
    } finally {
      set({ loading: '' })
    }
  },

  reset: () => set(initialData()),
}))
