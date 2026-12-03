import { create } from 'zustand'
import * as api from '../../api/profmat'
import type { LoadStatus } from '../../app/asyncState'
import { messageFor } from '../../app/asyncState'

type StrategyState = {
  strategies: any[]
  status: LoadStatus
  error: string
  loaded: boolean
  loading: boolean
  load: (token: string, force?: boolean) => Promise<void>
  generate: (token: string) => Promise<any[]>
  act: (token: string, recommendationId: string, status: string) => Promise<void>
  reset: () => void
}

const initialData = () => ({
  strategies: [],
  status: 'idle' as LoadStatus,
  error: '',
  loaded: false,
  loading: false,
})

export const useStrategyStore = create<StrategyState>((set, get) => ({
  ...initialData(),

  load: async (token, force) => {
    if (!force && get().loaded) return
    set({ status: 'loading', error: '' })
    try {
      set({
        strategies: await api.getStrategies(token),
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

  generate: async token => {
    set({ loading: true, error: '' })
    try {
      const strategies = await api.generateStrategies(token)
      set({
        strategies: strategies ?? [],
        status: 'ready',
        loaded: true,
      })
      return strategies ?? []
    } catch (failure) {
      set({ status: 'error', error: messageFor(failure) })
      throw failure
    } finally {
      set({ loading: false })
    }
  },

  act: async (token, recommendationId, status) => {
    await api.updateRecommendation(token, recommendationId, { status })
    set(state => ({
      strategies: state.strategies.map(strategy => ({
        ...strategy,
        recommendations: (strategy.recommendations || []).map((item: any) =>
          item.id === recommendationId ? { ...item, status } : item,
        ),
      })),
    }))
  },

  reset: () => set(initialData()),
}))
