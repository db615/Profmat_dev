import { create } from 'zustand'
import * as api from '../../api/profmat'
import type { LoadStatus } from '../../app/asyncState'
import { messageFor } from '../../app/asyncState'

type ChecklistsState = {
  lists: any[]
  status: LoadStatus
  error: string
  loaded: boolean
  load: (token: string, force?: boolean) => Promise<void>
  refresh: (token: string) => Promise<void>
  create: (token: string, data: any) => Promise<any>
  addItem: (token: string, checklistId: string, title: string) => Promise<void>
  completeItem: (token: string, checklistId: string, itemId: string) => Promise<void>
  removeItem: (token: string, checklistId: string, itemId: string) => Promise<void>
  removeList: (token: string, checklistId: string) => Promise<void>
  changeStatus: (token: string, checklistId: string, status: string) => Promise<void>
  reset: () => void
}

const initialData = () => ({
  lists: [],
  status: 'idle' as LoadStatus,
  error: '',
  loaded: false,
})

export const useChecklistsStore = create<ChecklistsState>((set, get) => ({
  ...initialData(),

  load: async (token, force) => {
    if (!force && get().loaded) return
    set({ status: 'loading', error: '' })
    try {
      set({
        lists: await api.getChecklists(token),
        status: 'ready',
        loaded: true,
      })
    } catch (failure) {
      set({
        status: 'error',
        error: messageFor(failure),
        loaded: false,
      })
      throw failure
    }
  },

  refresh: async token => {
    const lists = await api.getChecklists(token)
    set({ lists: lists ?? [], status: 'ready', error: '', loaded: true })
  },

  create: async (token, data) => {
    const created = await api.createChecklist(token, data)
    await get().refresh(token)
    return created
  },

  addItem: async (token, checklistId, title) => {
    await api.addChecklistItem(token, checklistId, { title })
    await get().refresh(token)
  },

  completeItem: async (token, checklistId, itemId) => {
    await api.completeChecklistItem(token, checklistId, itemId)
    await get().refresh(token)
  },

  removeItem: async (token, checklistId, itemId) => {
    await api.deleteChecklistItem(token, checklistId, itemId)
    await get().refresh(token)
  },

  removeList: async (token, checklistId) => {
    await api.deleteChecklist(token, checklistId)
    set(state => ({ lists: state.lists.filter(item => item.id !== checklistId) }))
  },

  changeStatus: async (token, checklistId, status) => {
    await api.updateChecklist(token, checklistId, { status })
    set(state => ({
      lists: state.lists.map(item =>
        item.id === checklistId ? { ...item, status } : item,
      ),
    }))
  },

  reset: () => set(initialData()),
}))
