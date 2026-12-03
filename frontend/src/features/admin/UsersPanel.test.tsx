// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfirmProvider } from '../../components/feedback/ConfirmProvider'
import { UsersPanel } from './UsersPanel'
import * as adminApi from './adminApi'
import type { AdminUser } from './adminApi'

vi.mock('./adminApi', () => ({
  getUsers: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}))

const users: AdminUser[] = [
  {
    id: 'u1',
    email: 'ada@example.com',
    full_name: 'Ada Lovelace',
    role: 'ADMIN',
    is_active: true,
    email_verified: true,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'u2',
    email: 'grace@example.com',
    full_name: 'Grace Hopper',
    role: 'USER',
    is_active: true,
    email_verified: true,
    created_at: '2026-01-02T00:00:00Z',
  },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('uses server pagination and confirms account deletion', async () => {
  vi.mocked(adminApi.getUsers).mockResolvedValue({
    items: users,
    total: 30,
    limit: 25,
    offset: 0,
  })
  vi.mocked(adminApi.deleteUser).mockResolvedValue({ status: 'deleted' })

  render(
    <ConfirmProvider>
      <UsersPanel token="token" show={vi.fn()} err={vi.fn()} />
    </ConfirmProvider>,
  )

  expect(await screen.findByText('ada@example.com')).toBeTruthy()
  expect(screen.getByText('1–25 of 30')).toBeTruthy()
  expect(adminApi.getUsers).toHaveBeenCalledWith(
    'token',
    expect.objectContaining({ limit: 25, offset: 0 }),
  )

  fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
  await waitFor(() =>
    expect(adminApi.getUsers).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({ limit: 25, offset: 25 }),
    ),
  )

  const deleteButtons = screen.getAllByRole('button', { name: 'Delete' })
  fireEvent.click(deleteButtons[0])
  expect(await screen.findByText('Delete this account?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }))

  await waitFor(() => expect(adminApi.deleteUser).toHaveBeenCalledWith('token', 'u1'))
})
