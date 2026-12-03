import { create } from 'zustand'
import * as api from '../../api/profmat'
import type { LoadStatus } from '../../app/asyncState'
import { messageFor } from '../../app/asyncState'

type OutreachDetails = {
  emails: any[]
  history: any[]
  checklists: any[]
  status: LoadStatus
  error: string
}

type OutreachState = {
  threads: any[]
  threadsStatus: LoadStatus
  threadsError: string
  threadsLoaded: boolean

  professors: any[]
  professorsStatus: LoadStatus
  professorsError: string
  professorsLoaded: boolean

  details: Record<string, OutreachDetails>

  loadThreads: (token: string, force?: boolean) => Promise<void>
  loadProfessors: (force?: boolean) => Promise<void>
  load: (token: string, force?: boolean) => Promise<void>
  refreshThreads: (token: string) => Promise<void>
  create: (token: string, data: any) => Promise<any>
  loadDetails: (token: string, id: string) => Promise<void>
  updateStage: (token: string, id: string, stage: string) => Promise<void>
  remove: (token: string, id: string) => Promise<void>
  addEmail: (token: string, id: string, data: any) => Promise<void>
  removeEmail: (token: string, id: string, emailId: string) => Promise<void>
  createChecklist: (token: string, id: string, title: string) => Promise<void>
  completeItem: (
    token: string,
    threadId: string,
    checklistId: string,
    itemId: string,
  ) => Promise<void>
  reset: () => void
}

const emptyDetails = (): OutreachDetails => ({
  emails: [],
  history: [],
  checklists: [],
  status: 'idle',
  error: '',
})

const initialData = () => ({
  threads: [],
  threadsStatus: 'idle' as LoadStatus,
  threadsError: '',
  threadsLoaded: false,
  professors: [],
  professorsStatus: 'idle' as LoadStatus,
  professorsError: '',
  professorsLoaded: false,
  details: {} as Record<string, OutreachDetails>,
})

export const useOutreachStore = create<OutreachState>((set, get) => ({
  ...initialData(),

  loadThreads: async (token, force) => {
    if (!force && get().threadsLoaded) return
    set({ threadsStatus: 'loading', threadsError: '' })
    try {
      set({
        threads: await api.getOutreach(token),
        threadsStatus: 'ready',
        threadsLoaded: true,
      })
    } catch (failure) {
      set({
        threadsStatus: 'error',
        threadsError: messageFor(failure),
        threadsLoaded: false,
      })
      throw failure
    }
  },

  loadProfessors: async force => {
    if (!force && get().professorsLoaded) return
    set({ professorsStatus: 'loading', professorsError: '' })
    try {
      const result = await api.searchProfessors({ limit: 100 })
      set({
        professors: result.items ?? [],
        professorsStatus: 'ready',
        professorsLoaded: true,
      })
    } catch (failure) {
      set({
        professorsStatus: 'error',
        professorsError: messageFor(failure),
        professorsLoaded: false,
      })
      throw failure
    }
  },

  load: async (token, force) => {
    const results = await Promise.allSettled([
      get().loadThreads(token, force),
      get().loadProfessors(force),
    ])
    const failure = results.find(result => result.status === 'rejected')
    if (failure && failure.status === 'rejected') throw failure.reason
  },

  refreshThreads: async token => {
    const threads = await api.getOutreach(token)
    set({
      threads: threads ?? [],
      threadsStatus: 'ready',
      threadsError: '',
      threadsLoaded: true,
    })
  },

  create: async (token, data) => {
    const created = await api.createOutreach(token, data)
    await get().refreshThreads(token)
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
      api.getOutreachEmails(token, id),
      api.getOutreachHistory(token, id),
      api.getOutreachChecklist(token, id),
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
          emails: value(0, current.emails),
          history: value(1, current.history),
          checklists: value(2, current.checklists),
          status: failed ? 'error' : 'ready',
          error: failed ? 'Some outreach details could not be loaded.' : '',
        },
      },
    }))
    if (failed) {
      const failure = results.find(result => result.status === 'rejected')
      if (failure && failure.status === 'rejected') throw failure.reason
    }
  },

  updateStage: async (token, id, stage) => {
    await api.updateOutreachStage(token, id, { stage })
    set(state => ({
      threads: state.threads.map(item =>
        item.id === id ? { ...item, stage } : item,
      ),
    }))
    if (get().details[id]) {
      await get().loadDetails(token, id).catch(() => {})
    }
  },

  remove: async (token, id) => {
    await api.deleteOutreach(token, id)
    set(state => {
      const details = { ...state.details }
      delete details[id]
      return {
        threads: state.threads.filter(item => item.id !== id),
        details,
      }
    })
  },

  addEmail: async (token, id, data) => {
    await api.addOutreachEmail(token, id, data)
    await get().loadDetails(token, id).catch(() => {})
  },

  removeEmail: async (token, id, emailId) => {
    await api.deleteOutreachEmail(token, id, emailId)
    await get().loadDetails(token, id).catch(() => {})
  },

  createChecklist: async (token, id, title) => {
    await api.createChecklist(token, {
      professor_outreach_id: id,
      title,
      checklist_type: 'OUTREACH',
    })
    await get().loadDetails(token, id).catch(() => {})
  },

  completeItem: async (token, threadId, checklistId, itemId) => {
    await api.completeChecklistItem(token, checklistId, itemId)
    await get().loadDetails(token, threadId).catch(() => {})
  },

  reset: () => set(initialData()),
}))
