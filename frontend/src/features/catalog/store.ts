import { create } from 'zustand'
import * as api from '../../api/profmat'
import type { LoadStatus } from '../../app/asyncState'
import { messageFor } from '../../app/asyncState'

type CatalogState = {
  home: any | null
  summary: any | null
  homeStatus: LoadStatus
  homeError: string
  homeLoaded: boolean

  countries: any[]
  countriesStatus: LoadStatus
  countriesError: string
  countriesLoaded: boolean

  country: string
  universities: any[]
  universitiesStatus: LoadStatus
  universitiesError: string
  universitiesLoaded: boolean
  universitiesCountry: string

  selectedUniversityId: string
  university: any | null
  programs: any[]
  professors: any[]
  funding: any[]
  detailStatus: LoadStatus
  detailError: string

  visas: Record<string, any[]>
  visaStatus: Record<string, LoadStatus>
  visaError: Record<string, string>

  loadHome: (force?: boolean) => Promise<void>
  loadCountries: (force?: boolean) => Promise<void>
  setCountry: (value: string) => void
  loadUniversities: (force?: boolean) => Promise<void>
  setSelectedUniversityId: (id: string) => void
  loadUniversityDetail: (id: string) => Promise<void>
  loadVisas: (countryCode: string, force?: boolean) => Promise<void>
  reset: () => void
}

const initialData = () => ({
  home: null,
  summary: null,
  homeStatus: 'idle' as LoadStatus,
  homeError: '',
  homeLoaded: false,
  countries: [],
  countriesStatus: 'idle' as LoadStatus,
  countriesError: '',
  countriesLoaded: false,
  country: '',
  universities: [],
  universitiesStatus: 'idle' as LoadStatus,
  universitiesError: '',
  universitiesLoaded: false,
  universitiesCountry: '',
  selectedUniversityId: '',
  university: null,
  programs: [],
  professors: [],
  funding: [],
  detailStatus: 'idle' as LoadStatus,
  detailError: '',
  visas: {} as Record<string, any[]>,
  visaStatus: {} as Record<string, LoadStatus>,
  visaError: {} as Record<string, string>,
})

let detailRequest = 0

export const useCatalogStore = create<CatalogState>((set, get) => ({
  ...initialData(),

  loadHome: async force => {
    if (!force && get().homeLoaded) return
    set({ homeStatus: 'loading', homeError: '' })
    const [home, summary] = await Promise.allSettled([
      api.getHome(),
      api.getHomeSummary(),
    ])
    const homeValue = home.status === 'fulfilled' ? home.value : null
    const summaryValue = summary.status === 'fulfilled' ? summary.value : null
    const online = homeValue !== null || summaryValue !== null
    set({
      home: homeValue ?? get().home,
      summary: summaryValue ?? get().summary,
      homeStatus: online ? 'ready' : 'error',
      homeError: online ? '' : 'The desk could not reach the server.',
      homeLoaded: online,
    })
  },

  loadCountries: async force => {
    if (!force && get().countriesLoaded) return
    set({ countriesStatus: 'loading', countriesError: '' })
    try {
      set({
        countries: await api.getCountries(),
        countriesStatus: 'ready',
        countriesLoaded: true,
      })
    } catch (failure) {
      set({
        countriesStatus: 'error',
        countriesError: messageFor(failure),
        countriesLoaded: false,
      })
      throw failure
    }
  },

  setCountry: value => set({ country: value }),

  loadUniversities: async force => {
    const current = get()
    if (
      !force &&
      current.universitiesLoaded &&
      current.universitiesCountry === current.country
    ) {
      return
    }
    set({ universitiesStatus: 'loading', universitiesError: '' })
    try {
      set({
        universities: await api.getUniversities({ country_code: current.country }),
        universitiesStatus: 'ready',
        universitiesLoaded: true,
        universitiesCountry: current.country,
      })
    } catch (failure) {
      set({
        universitiesStatus: 'error',
        universitiesError: messageFor(failure),
        universitiesLoaded: false,
      })
      throw failure
    }
  },

  setSelectedUniversityId: id => set({ selectedUniversityId: id }),

  loadUniversityDetail: async id => {
    if (!id) {
      detailRequest += 1
      set({
        university: null,
        programs: [],
        professors: [],
        funding: [],
        detailStatus: 'idle',
        detailError: '',
      })
      return
    }

    const requestId = ++detailRequest
    set({ detailStatus: 'loading', detailError: '' })
    try {
      const [university, programs, professors, funding] = await Promise.all([
        api.getUniversity(id),
        api.getPrograms(id),
        api.getUniversityProfessors(id),
        api.getFunding(id),
      ])
      if (requestId !== detailRequest) return
      set({
        university,
        programs: programs ?? [],
        professors: professors ?? [],
        funding: funding ?? [],
        detailStatus: 'ready',
      })
    } catch (failure) {
      if (requestId !== detailRequest) return
      set({ detailStatus: 'error', detailError: messageFor(failure) })
      throw failure
    }
  },

  loadVisas: async (countryCode, force) => {
    if (!countryCode) return
    if (!force && get().visaStatus[countryCode] === 'ready') return
    set(state => ({
      visaStatus: { ...state.visaStatus, [countryCode]: 'loading' },
      visaError: { ...state.visaError, [countryCode]: '' },
    }))
    try {
      const visas = await api.getVisas(countryCode)
      set(state => ({
        visas: { ...state.visas, [countryCode]: visas ?? [] },
        visaStatus: { ...state.visaStatus, [countryCode]: 'ready' },
      }))
    } catch (failure) {
      set(state => ({
        visaStatus: { ...state.visaStatus, [countryCode]: 'error' },
        visaError: { ...state.visaError, [countryCode]: messageFor(failure) },
      }))
      throw failure
    }
  },

  reset: () => {
    detailRequest += 1
    set(initialData())
  },
}))
