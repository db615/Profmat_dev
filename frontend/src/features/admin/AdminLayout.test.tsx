// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it } from 'vitest'
import { AdminLayout } from './AdminLayout'

afterEach(() => {
  cleanup()
  document.title = ''
})

function renderAdmin(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<div>Overview page</div>} />
          <Route path="users" element={<div>Users page</div>} />
          <Route path="professors" element={<div>Professors page</div>} />
          <Route path="catalog" element={<div>Catalog page</div>} />
          <Route path="content" element={<div>Content page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

it('renders the admin menu and the active nested page', () => {
  renderAdmin('/admin/users')

  expect(screen.getByRole('heading', { name: 'Administration' })).toBeTruthy()
  expect(screen.getByText('Users page')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Users' }).getAttribute('aria-current')).toBe('page')
  expect(document.title).toBe('Users · PROFMAT')
})

it('opens the overview at the admin root', () => {
  renderAdmin('/admin')

  expect(screen.getByText('Overview page')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Overview' }).getAttribute('aria-current')).toBe('page')
  expect(document.title).toBe('Overview · PROFMAT')
})
