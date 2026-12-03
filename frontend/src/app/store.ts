import { create } from 'zustand'
import type { Session } from '../api/auth'
import { toast } from '../components/feedback/toastStore'

type SessionState = {
  session: Session | null
  setSession: (session: Session | null) => void
}

/** One owner for the signed-in session; the access token stays in memory only. */
export const useSessionStore = create<SessionState>(set => ({
  session: null,
  setSession: session => set({ session }),
}))

/** The current bearer token, or an empty string when signed out. */
export const useToken = () => useSessionStore(state => state.session?.accessToken ?? '')

type NoticeState = {
  notice: string
  error: string
  show: (message: string) => void
  fail: (failure: unknown) => void
  clear: () => void
}

let noticeTimer: number | undefined

/** Shared toast/error channel so tabs do not need show/err props. */
export const useNoticeStore = create<NoticeState>((set, get) => ({
  notice: '',
  error: '',
  show: message => {
    window.clearTimeout(noticeTimer)
    set({ notice: message, error: '' })
    toast.success(message)
    noticeTimer = window.setTimeout(() => get().clear(), 3000)
  },
  fail: failure => {
    const message = failure instanceof Error ? failure.message : 'Something went wrong'
    set({ notice: '', error: message })
    toast.error(message)
  },
  clear: () => set({ notice: '', error: '' }),
}))
