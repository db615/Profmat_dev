import { create } from 'zustand'
import * as api from '../../api/profmat'
import type { LoadStatus } from '../../app/asyncState'
import { messageFor } from '../../app/asyncState'

type ApplicationDetails = {
  notes: any[]
  documents: any[]
  history: any[]
  checklists: any[]
  status: LoadStatus
  error: string
}

type ApplicationsState = {
  applications: any[]
  applicationsStatus: LoadStatus
  applicationsError: string
  applicationsLoaded: boolean

  universities: any[]
  programsByUniversity: Record<string, any[]>
  catalogStatus: LoadStatus
  catalogError: string
  catalogLoaded: boolean

  details: Record<string, ApplicationDetails>

  loadApplications: (token: string, force?: boolean) => Promise<void>
  loadCatalog: (token: string, force?: boolean) => Promise<void>
  load: (token: string, force?: boolean) => Promise<void>
  refreshApplications: (token: string) => Promise<void>
  create: (token: string, data: any) => Promise<any>
  loadDetails: (token: string, id: string) => Promise<void>
  updateStage: (token: string, id: string, stage: string) => Promise<void>
  archive: (token: string, id: string) => Promise<void>
  addNote: (token: string, id: string, body: string) => Promise<void>
  removeNote: (token: string, id: string, noteId: string) => Promise<void>
  addDocument: (token: string, id: string, data: any) => Promise<void>
  removeDocument: (token: string, id: string, documentId: string) => Promise<void>
  createChecklist: (token: string, id: string, title: string) => Promise<void>
  completeItem: (
    token: string,
    applicationId: string,
    checklistId: string,
    itemId: string,
  ) => Promise<void>
  reset: () => void
}

const emptyDetails = (): ApplicationDetails => ({
  notes: [],
  documents: [],
  history: [],
  checklists: [],
  status: 'idle',
  error: '',
})

const initialData = () => ({
  applications: [],
  applicationsStatus: 'idle' as LoadStatus,
  applicationsError: '',
  applicationsLoaded: false,
  universities: [],
  programsByUniversity: {} as Record<string, any[]>,
  catalogStatus: 'idle' as LoadStatus,
  catalogError: '',
  catalogLoaded: false,
  details: {} as Record<string, ApplicationDetails>,
})

export const useApplicationsStore = create<ApplicationsState>((set, get) => ({
  ...initialData(),

  loadApplications: async (token, force) => {
    if (!force && get().applicationsLoaded) return
    set({ applicationsStatus: 'loading', applicationsError: '' })
    try {
      set({
        applications: await api.getApplications(token),
        applicationsStatus: 'ready',
        applicationsLoaded: true,
      })
    } catch (failure) {
      set({
        applicationsStatus: 'error',
        applicationsError: messageFor(failure),
        applicationsLoaded: false,
      })
      throw failure
    }
  },

  loadCatalog: async (_token, force) => {
    if (!force && get().catalogLoaded) return
    set({ catalogStatus: 'loading', catalogError: '' })
    try {
      const universities = await api.getUniversities()
      const results = await Promise.allSettled(
        universities.map(async (item: any) => [item.id, await api.getPrograms(item.id)] as const),
      )
      const programsByUniversity = Object.fromEntries(
        results.flatMap(result => (result.status === 'fulfilled' ? [result.value] : [])),
      ) as Record<string, any[]>
      set({
        universities,
        programsByUniversity,
        catalogStatus: 'ready',
        catalogLoaded: true,
      })
    } catch (failure) {
      set({
        catalogStatus: 'error',
        catalogError: messageFor(failure),
        catalogLoaded: false,
      })
      throw failure
    }
  },

  load: async (token, force) => {
    const results = await Promise.allSettled([
      get().loadApplications(token, force),
      get().loadCatalog(token, force),
    ])
    const failure = results.find(result => result.status === 'rejected')
    if (failure && failure.status === 'rejected') throw failure.reason
  },

  refreshApplications: async token => {
    const applications = await api.getApplications(token)
    set({
      applications: applications ?? [],
      applicationsStatus: 'ready',
      applicationsError: '',
      applicationsLoaded: true,
    })
  },

  create: async (token, data) => {
    const created = await api.createApplication(token, data)
    await get().refreshApplications(token)
    return created
  },

  loadDetails: async (token, id) => {
    const current = get().details[id] ?? emptyDetails()
    set(state => ({
      details: {
        ...state.details,
        [id]: { ...current, status: 'loading', error: '' },
      },
    }))
    const results = await Promise.allSettled([
      api.getApplicationNotes(token, id),
      api.getApplicationDocuments(token, id),
      api.getApplicationHistory(token, id),
      api.getApplicationChecklist(token, id),
    ])
    const value = (index: number, fallback: any) => {
      const result = results[index]
      return result.status === 'fulfilled' && result.value != null
        ? result.value
        : fallback
    }
    const failed = results.some(result => result.status === 'rejected')
    set(state => ({
      details: {
        ...state.details,
        [id]: {
          notes: value(0, current.notes),
          documents: value(1, current.documents),
          history: value(2, current.history),
          checklists: value(3, current.checklists),
          status: failed ? 'error' : 'ready',
          error: failed ? 'Some application details could not be loaded.' : '',
        },
      },
    }))
    if (failed) {
      const failure = results.find(result => result.status === 'rejected')
      if (failure && failure.status === 'rejected') throw failure.reason
    }
  },

  updateStage: async (token, id, stage) => {
    await api.updateApplicationStage(token, id, { stage })
    set(state => ({
      applications: state.applications.map(item =>
        item.id === id ? { ...item, stage } : item,
      ),
    }))
    if (get().details[id]) {
      await get().loadDetails(token, id).catch(() => {})
    }
  },

  archive: async (token, id) => {
    await api.archiveApplication(token, id)
    await get().refreshApplications(token)
  },

  addNote: async (token, id, body) => {
    await api.addApplicationNote(token, id, { body })
    await get().loadDetails(token, id).catch(() => {})
  },

  removeNote: async (token, id, noteId) => {
    await api.deleteApplicationNote(token, id, noteId)
    await get().loadDetails(token, id).catch(() => {})
  },

  addDocument: async (token, id, data) => {
    await api.addApplicationDocument(token, id, data)
    await get().loadDetails(token, id).catch(() => {})
  },

  removeDocument: async (token, id, documentId) => {
    await api.deleteApplicationDocument(token, id, documentId)
    await get().loadDetails(token, id).catch(() => {})
  },

  createChecklist: async (token, id, title) => {
    await api.createChecklist(token, {
      university_application_id: id,
      title,
      checklist_type: 'APPLICATION',
    })
    await get().loadDetails(token, id).catch(() => {})
  },

  completeItem: async (token, applicationId, checklistId, itemId) => {
    await api.completeChecklistItem(token, checklistId, itemId)
    await get().loadDetails(token, applicationId).catch(() => {})
  },

  reset: () => set(initialData()),
}))
