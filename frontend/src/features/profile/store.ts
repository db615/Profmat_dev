import { create } from 'zustand'
import * as api from '../../api/profmat'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

type ProfileState = {
  academic: any
  research: any
  cvs: any[]
  preferences: any[]
  completeness: any | null
  degrees: any[]
  scores: any[]
  experiences: any[]
  publications: any[]
  status: LoadStatus
  error: string
  loaded: boolean
  load: (token: string) => Promise<void>
  refreshCompleteness: (token: string) => Promise<void>
  saveAcademic: (token: string, data: any) => Promise<any>
  saveResearch: (token: string, data: any) => Promise<any>
  uploadCv: (token: string, file: File, version?: string) => Promise<any>
  deleteCv: (token: string, id: string) => Promise<void>
  applyCv: (token: string, id: string, data: any) => Promise<any>
  addPreference: (token: string, data: any) => Promise<any>
  deletePreference: (token: string, id: string) => Promise<void>
  addDegree: (token: string, data: any) => Promise<any>
  deleteDegree: (token: string, id: string) => Promise<void>
  addScore: (token: string, data: any) => Promise<any>
  deleteScore: (token: string, id: string) => Promise<void>
  addExperience: (token: string, data: any) => Promise<any>
  deleteExperience: (token: string, id: string) => Promise<void>
  addPublication: (token: string, data: any) => Promise<any>
  deletePublication: (token: string, id: string) => Promise<void>
  reset: () => void
}

const initialData = () => ({
  academic: {},
  research: {},
  cvs: [],
  preferences: [],
  completeness: null,
  degrees: [],
  scores: [],
  experiences: [],
  publications: [],
  status: 'idle' as LoadStatus,
  error: '',
  loaded: false,
})

const byDegree = (a: any, b: any) =>
  Number(a.start_year ?? Number.MAX_SAFE_INTEGER) -
    Number(b.start_year ?? Number.MAX_SAFE_INTEGER) ||
  String(a.degree_level ?? '').localeCompare(String(b.degree_level ?? ''))

const byScore = (a: any, b: any) =>
  String(a.test_type ?? '').localeCompare(String(b.test_type ?? '')) ||
  String(a.test_date ?? '').localeCompare(String(b.test_date ?? ''))

const byExperience = (a: any, b: any) =>
  String(b.start_date ?? '').localeCompare(String(a.start_date ?? '')) ||
  String(a.title ?? '').localeCompare(String(b.title ?? ''))

const byPublication = (a: any, b: any) =>
  Number(b.year ?? 0) - Number(a.year ?? 0) ||
  String(a.title ?? '').localeCompare(String(b.title ?? ''))

export const useProfileStore = create<ProfileState>((set, get) => ({
  ...initialData(),

  load: async token => {
    if (!token) {
      set({ ...initialData(), loaded: true })
      return
    }

    set({ status: 'loading', error: '' })
    const results = await Promise.allSettled([
      api.getAcademicProfile(token),
      api.getResearchProfile(token),
      api.getCVs(token),
      api.getPreferences(token),
      api.getCompleteness(token),
      api.getDegrees(token),
      api.getTestScores(token),
      api.getExperiences(token),
      api.getPublications(token),
    ])

    const current = get()
    const value = (index: number, fallback: any) => {
      const result = results[index]
      return result.status === 'fulfilled' && result.value != null
        ? result.value
        : fallback
    }
    const failed = results.some(result => result.status === 'rejected')

    set({
      academic: value(0, current.academic),
      research: value(1, current.research),
      cvs: value(2, current.cvs),
      preferences: value(3, current.preferences),
      completeness: value(4, current.completeness),
      degrees: value(5, current.degrees),
      scores: value(6, current.scores),
      experiences: value(7, current.experiences),
      publications: value(8, current.publications),
      status: failed ? 'error' : 'ready',
      error: failed ? 'Some profile data could not be loaded.' : '',
      loaded: true,
    })
  },

  refreshCompleteness: async token => {
    try {
      set({ completeness: await api.getCompleteness(token) })
    } catch {
      // Completeness is advisory; keep the last known value.
    }
  },

  saveAcademic: async (token, data) => {
    const academic = await api.saveAcademicProfile(token, data)
    set({ academic: academic ?? {} })
    await get().refreshCompleteness(token)
    return academic
  },

  saveResearch: async (token, data) => {
    const research = await api.saveResearchProfile(token, data)
    set({ research: research ?? {} })
    await get().refreshCompleteness(token)
    return research
  },

  uploadCv: async (token, file, version) => {
    const created = await api.uploadCV(token, file, version)
    set(state => ({
      cvs: [created, ...state.cvs.filter(item => item.id !== created.id)],
    }))
    await get().refreshCompleteness(token)
    return created
  },

  deleteCv: async (token, id) => {
    await api.deleteCV(token, id)
    set(state => ({ cvs: state.cvs.filter(item => item.id !== id) }))
    await get().refreshCompleteness(token)
  },

  applyCv: async (token, id, data) => {
    const result = await api.applyCV(token, id, data)
    if (result?.completeness) set({ completeness: result.completeness })
    await get().load(token)
    return result
  },

  addPreference: async (token, data) => {
    const created = await api.addPreference(token, data)
    set(state => ({ preferences: [...state.preferences, created] }))
    await get().refreshCompleteness(token)
    return created
  },

  deletePreference: async (token, id) => {
    await api.deletePreference(token, id)
    set(state => ({ preferences: state.preferences.filter(item => item.id !== id) }))
    await get().refreshCompleteness(token)
  },

  addDegree: async (token, data) => {
    const created = await api.addDegree(token, data)
    set(state => ({ degrees: [...state.degrees, created].sort(byDegree) }))
    await get().refreshCompleteness(token)
    return created
  },

  deleteDegree: async (token, id) => {
    await api.deleteDegree(token, id)
    set(state => ({ degrees: state.degrees.filter(item => item.id !== id) }))
    await get().refreshCompleteness(token)
  },

  addScore: async (token, data) => {
    const created = await api.addTestScore(token, data)
    set(state => ({ scores: [...state.scores, created].sort(byScore) }))
    await get().refreshCompleteness(token)
    return created
  },

  deleteScore: async (token, id) => {
    await api.deleteTestScore(token, id)
    set(state => ({ scores: state.scores.filter(item => item.id !== id) }))
    await get().refreshCompleteness(token)
  },

  addExperience: async (token, data) => {
    const created = await api.addExperience(token, data)
    set(state => ({
      experiences: [...state.experiences, created].sort(byExperience),
    }))
    await get().refreshCompleteness(token)
    return created
  },

  deleteExperience: async (token, id) => {
    await api.deleteExperience(token, id)
    set(state => ({
      experiences: state.experiences.filter(item => item.id !== id),
    }))
    await get().refreshCompleteness(token)
  },

  addPublication: async (token, data) => {
    const created = await api.addPublication(token, data)
    set(state => ({
      publications: [...state.publications, created].sort(byPublication),
    }))
    await get().refreshCompleteness(token)
    return created
  },

  deletePublication: async (token, id) => {
    await api.deletePublication(token, id)
    set(state => ({
      publications: state.publications.filter(item => item.id !== id),
    }))
    await get().refreshCompleteness(token)
  },

  reset: () => set(initialData()),
}))
