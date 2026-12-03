import { create } from 'zustand'
import type { Session } from '../api/auth'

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
    noticeTimer = window.setTimeout(() => get().clear(), 3000)
  },
  fail: failure =>
    set({
      notice: '',
      error: failure instanceof Error ? failure.message : 'Something went wrong',
    }),
  clear: () => set({ notice: '', error: '' }),
}))
