import { useState } from 'react'
import type { FormEvent } from 'react'
import { Panel, Tag } from '../../components/ui'
import { DataTable } from '../../components/data/DataTable'
import type { DataTableColumn } from '../../components/data/DataTable'
import { useConfirm } from '../../components/feedback/confirmContext'
import { usePaginatedResource } from '../../hooks/usePaginatedResource'
import * as adminApi from './adminApi'
import type { AdminUser } from './adminApi'

type UserFilters = { q: string }

export function UsersPanel({
  token,
  show,
  err,
}: {
  token: string
  show: (message: string) => void
  err: (error: unknown) => void
}) {
  const confirm = useConfirm()
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState('')
  const {
    rows,
    total,
    page,
    pageSize,
    filters,
    loading,
    error,
    setPage,
    setPageSize,
    setFilters,
    reload,
  } =
    usePaginatedResource<AdminUser, UserFilters>({
      load: params => adminApi.getUsers(token, params),
      initialFilters: { q: '' },
      initialPageSize: 25,
      onError: err,
    })

  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    setFilters({ q: search.trim() })
  }

  const run = async (id: string, action: () => Promise<unknown>, message: string) => {
    setBusy(id)
    try {
      await action()
      show(message)
      reload()
    } catch (failure) {
      err(failure)
    } finally {
      setBusy('')
    }
  }

  const columns: DataTableColumn<AdminUser>[] = [
    { key: 'email', header: 'Email', cell: user => user.email },
    { key: 'name', header: 'Name', cell: user => user.full_name || '—' },
    {
      key: 'role',
      header: 'Role',
      cell: user => <Tag>{user.role === 'ADMIN' ? 'Administrator' : 'Student'}</Tag>,
    },
    { key: 'status', header: 'Status', cell: user => (user.is_active ? 'Active' : 'Disabled') },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: user => (
        <div className="row table-actions">
          <button
            className="ghost-button button-small"
            disabled={busy === user.id}
            onClick={() =>
              run(
                user.id,
                () =>
                  adminApi.updateUser(token, user.id, {
                    role: user.role === 'ADMIN' ? 'USER' : 'ADMIN',
                  }),
                'Role updated.',
              )
            }
          >
            {user.role === 'ADMIN' ? 'Make student' : 'Make admin'}
          </button>
          <button
            className="ghost-button button-small"
            disabled={busy === user.id}
            onClick={() =>
              run(
                user.id,
                () => adminApi.updateUser(token, user.id, { is_active: !user.is_active }),
                user.is_active ? 'Account disabled.' : 'Account enabled.',
              )
            }
          >
            {user.is_active ? 'Disable' : 'Enable'}
          </button>
          <button
            className="ghost-button button-small danger-text"
            disabled={busy === user.id}
            onClick={async () => {
              const accepted = await confirm({
                title: 'Delete this account?',
                message: `${user.email} will lose access immediately. This cannot be undone.`,
                confirmLabel: 'Delete account',
                tone: 'danger',
              })
              if (!accepted) return
              run(user.id, () => adminApi.deleteUser(token, user.id), 'Account deleted.')
            }}
          >
            Delete
          </button>
        </div>
      ),
    },
  ]

  return (
    <Panel
      title="Users"
      subtitle={`${total} account${total === 1 ? '' : 's'}`}
      action={
        <form className="row" onSubmit={submitSearch}>
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search email or name"
            aria-label="Search users"
          />
          <button className="secondary-button" type="submit">
            Search
          </button>
        </form>
      }
    >
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={user => user.id}
        loading={loading}
        error={error}
        empty={filters.q ? 'No accounts match this search.' : 'No accounts found.'}
        caption="User accounts"
        pagination={{
          page,
          pageSize,
          total,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
      />
    </Panel>
  )
}
