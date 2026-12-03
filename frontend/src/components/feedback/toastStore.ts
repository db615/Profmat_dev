import { create } from 'zustand'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'

export type Toast = {
  id: string
  tone: ToastTone
  title?: string
  message: string
}

type PushToast = {
  tone: ToastTone
  message: string
  title?: string
  duration?: number
}

type ToastState = {
  toasts: Toast[]
  push: (toast: PushToast) => string
  dismiss: (id: string) => void
  clear: () => void
}

const timers = new Map<string, ReturnType<typeof setTimeout>>()
let nextId = 0

const defaultDuration = (tone: ToastTone) => {
  if (tone === 'error') return 8000
  if (tone === 'warning') return 6000
  return 4000
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  push: ({ tone, message, title, duration }) => {
    const id = `toast-${++nextId}`
    const delay = duration ?? defaultDuration(tone)
    set(state => ({ toasts: [...state.toasts, { id, tone, title, message }] }))
    if (delay > 0) {
      timers.set(
        id,
        setTimeout(() => get().dismiss(id), delay),
      )
    }
    return id
  },

  dismiss: id => {
    const timer = timers.get(id)
    if (timer) clearTimeout(timer)
    timers.delete(id)
    set(state => ({ toasts: state.toasts.filter(toast => toast.id !== id) }))
  },

  clear: () => {
    for (const timer of timers.values()) clearTimeout(timer)
    timers.clear()
    set({ toasts: [] })
  },
}))

export const toast = {
  success: (message: string, title?: string) =>
    useToastStore.getState().push({ tone: 'success', message, title }),
  error: (message: string, title?: string) =>
    useToastStore.getState().push({ tone: 'error', message, title }),
  warning: (message: string, title?: string) =>
    useToastStore.getState().push({ tone: 'warning', message, title }),
  info: (message: string, title?: string) =>
    useToastStore.getState().push({ tone: 'info', message, title }),
}
