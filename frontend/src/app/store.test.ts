// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import { useNoticeStore, useSessionStore } from './store'
import type { Session } from '../api/auth'

const session: Session = {
  accessToken: 'test-token',
  expiresAt: Date.now() + 60_000,
  user: {
    id: 'user-1',
    email: 'demo@profmat.app',
    full_name: 'Aarav Sharma',
    role: 'USER',
    is_active: true,
    email_verified: true,
    created_at: '2026-01-01T00:00:00Z',
  },
}

afterEach(() => {
  useSessionStore.setState({ session: null })
  useNoticeStore.setState({ notice: '', error: '' })
  vi.useRealTimers()
})

it('keeps the signed-in session in one store', () => {
  expect(useSessionStore.getState().session).toBeNull()
  useSessionStore.getState().setSession(session)
  expect(useSessionStore.getState().session).toBe(session)
  expect(useSessionStore.getState().session?.accessToken).toBe('test-token')
  useSessionStore.getState().setSession(null)
  expect(useSessionStore.getState().session).toBeNull()
})

it('shows a notice and clears it after three seconds', () => {
  vi.useFakeTimers()
  useNoticeStore.getState().show('Application created')
  expect(useNoticeStore.getState().notice).toBe('Application created')
  expect(useNoticeStore.getState().error).toBe('')
  vi.advanceTimersByTime(3000)
  expect(useNoticeStore.getState().notice).toBe('')
})

it('keeps one error message and clears the notice when failing', () => {
  useNoticeStore.getState().show('Saved')
  useNoticeStore.getState().fail(new Error('Deadline is required'))
  expect(useNoticeStore.getState().error).toBe('Deadline is required')
  expect(useNoticeStore.getState().notice).toBe('')
  useNoticeStore.getState().clear()
  expect(useNoticeStore.getState().error).toBe('')
})

it('falls back to a plain message for unknown failures', () => {
  useNoticeStore.getState().fail('offline')
  expect(useNoticeStore.getState().error).toBe('Something went wrong')
})
