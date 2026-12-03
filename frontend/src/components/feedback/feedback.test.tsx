// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ConfirmProvider } from './ConfirmProvider'
import { useConfirm } from './confirmContext'
import { ToastViewport } from './ToastViewport'
import { toast, useToastStore } from './toastStore'

afterEach(() => {
  cleanup()
  useToastStore.getState().clear()
  document.title = ''
})

it('queues, shows, and dismisses toasts', async () => {
  render(<ToastViewport />)

  toast.success('Application saved.')
  toast.error('Could not reach the server.')

  expect(await screen.findByText('Application saved.')).toBeTruthy()
  expect(screen.getByText('Could not reach the server.')).toBeTruthy()

  const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss notification' })
  fireEvent.click(dismissButtons[0])

  await waitFor(() => expect(screen.queryByText('Application saved.')).toBeNull())
  expect(screen.getByText('Could not reach the server.')).toBeTruthy()
})

function Ask({ tone = 'default' as const }: { tone?: 'default' | 'danger' }) {
  const confirm = useConfirm()
  return (
    <button
      onClick={async () => {
        const accepted = await confirm({
          title: 'Delete this record?',
          message: 'This cannot be undone.',
          confirmLabel: 'Delete',
          tone,
        })
        document.title = accepted ? 'accepted' : 'cancelled'
      }}
    >
      Ask
    </button>
  )
}

it('resolves confirmations from the dialog actions', async () => {
  render(
    <ConfirmProvider>
      <Ask />
    </ConfirmProvider>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('Delete this record?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(document.title).toBe('accepted'))

  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('Delete this record?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(document.title).toBe('cancelled'))
})
