import { create } from 'zustand'
import * as api from '../../api/profmat'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

type ProfessorFilters = {
  countries: any[]
  universities: any[]
}

type Opportunities = {
  funding: any[]
  programs: any[]
}

type ProfessorState = {
  filters: ProfessorFilters
  filtersLoaded: boolean
  q: string
  country: string
  university: string
  submitted: string
  items: any[]
  total: number
  listStatus: LoadStatus
  listError: string
  selectedId: string
  detail: any | null
  match: any | null
  opportunities: Opportunities
  related: any[]
  detailStatus: LoadStatus
  detailError: string
  saved: any[]
  savedStatus: LoadStatus
  savedError: string
  setQ: (value: string) => void
  submitQuery: () => void
  setCountry: (value: string) => void
  setUniversity: (value: string) => void
  setSelectedId: (id: string) => void
  loadFilters: () => Promise<void>
  fetchList: () => Promise<void>
  loadDetail: (id: string, token: string) => Promise<void>
  loadSaved: (token: string) => Promise<void>
  save: (token: string, professorId: string) => Promise<void>
  unsave: (token: string, savedId: string) => Promise<void>
  reset: () => void
}

const emptyOpportunities = (): Opportunities => ({ funding: [], programs: [] })

const initialData = () => ({
  filters: { countries: [], universities: [] },
  filtersLoaded: false,
  q: '',
  country: '',
  university: '',
  submitted: '',
  items: [],
  total: 0,
  listStatus: 'idle' as LoadStatus,
  listError: '',
  selectedId: '',
  detail: null,
  match: null,
  opportunities: emptyOpportunities(),
  related: [],
  detailStatus: 'idle' as LoadStatus,
  detailError: '',
  saved: [],
  savedStatus: 'idle' as LoadStatus,
  savedError: '',
})

let listRequest = 0
let detailRequest = 0

const messageFor = (failure: unknown) =>
  failure instanceof Error ? failure.message : 'Something went wrong'

export const useProfessorStore = create<ProfessorState>((set, get) => ({
  ...initialData(),

  setQ: value => set({ q: value }),
  setCountry: value => set({ country: value }),
  setUniversity: value => set({ university: value }),
  submitQuery: () => set({ submitted: get().q.trim() }),
  setSelectedId: id => set({ selectedId: id }),

  loadFilters: async () => {
    try {
      const filters = await api.getProfessorFilters()
      set({
        filters: {
          countries: filters?.countries ?? [],
          universities: filters?.universities ?? [],
        },
        filtersLoaded: true,
      })
    } catch (failure) {
      set({ filtersLoaded: true })
      throw failure
    }
  },

  fetchList: async () => {
    const requestId = ++listRequest
    const { submitted, country, university } = get()
    set({ listStatus: 'loading', listError: '' })
    try {
      const result = await api.searchProfessors({
        q: submitted,
        country_code: country,
        university_id: university,
        limit: 50,
      })
      if (requestId !== listRequest) return
      set(state => ({
        items: result.items,
        total: result.total,
        selectedId: state.selectedId || result.items[0]?.id || '',
        listStatus: 'ready',
      }))
    } catch (failure) {
      if (requestId !== listRequest) return
      set({ listStatus: 'error', listError: messageFor(failure) })
      throw failure
    }
  },

  loadDetail: async (id, token) => {
    if (!id) {
      detailRequest += 1
      set({
        detail: null,
        match: null,
        opportunities: emptyOpportunities(),
        related: [],
        detailStatus: 'idle',
        detailError: '',
      })
      return
    }

    const requestId = ++detailRequest
    set({ detailStatus: 'loading', detailError: '' })
    try {
      const [professor, match, opportunities, related] = await Promise.all([
        api.getProfessor(id),
        api.getProfessorMatchDetails(id, token),
        api.getProfessorOpportunities(id),
        api.getRelatedProfessors(id),
      ])
      if (requestId !== detailRequest) return
      set({
        detail: professor,
        match,
        opportunities: {
          funding: opportunities?.funding ?? [],
          programs: opportunities?.programs ?? [],
        },
        related: related ?? [],
        detailStatus: 'ready',
      })
    } catch (failure) {
      if (requestId !== detailRequest) return
      set({ detailStatus: 'error', detailError: messageFor(failure) })
      throw failure
    }
  },

  loadSaved: async token => {
    set({ savedStatus: 'loading', savedError: '' })
    try {
      const saved = await api.getSavedProfessors(token)
      set({ saved: saved ?? [], savedStatus: 'ready' })
    } catch (failure) {
      set({
        saved: get().saved,
        savedStatus: 'error',
        savedError: messageFor(failure),
      })
    }
  },

  save: async (token, professorId) => {
    await api.saveProfessor(token, { professor_id: professorId })
    await get().loadSaved(token)
  },

  unsave: async (token, savedId) => {
    await api.deleteSavedProfessor(token, savedId)
    await get().loadSaved(token)
  },

  reset: () => {
    listRequest += 1
    detailRequest += 1
    set(initialData())
  },
}))
