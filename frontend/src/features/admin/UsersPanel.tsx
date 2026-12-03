import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Panel, Empty, Tag } from '../../components/ui'
import * as adminApi from './adminApi'
import type { AdminUser } from './adminApi'

export function UsersPanel({
  token,
  show,
  err,
}: {
  token: string
  show: (message: string) => void
  err: (error: unknown) => void
}) {
  const [rows, setRows] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState('')

  const load = async (search = q) => {
    try {
      const page = await adminApi.getUsers(token, { q: search, limit: 100 })
      setRows(page.items)
      setTotal(page.total)
    } catch (error) {
      err(error)
    }
  }

  useEffect(() => {
    load('')
  }, [token])

  const run = async (id: string, action: () => Promise<unknown>, message: string) => {
    setBusy(id)
    try {
      await action()
      show(message)
      await load()
    } catch (error) {
      err(error)
    } finally {
      setBusy('')
    }
  }

  const search = (event: FormEvent) => {
    event.preventDefault()
    load()
  }

  return (
    <Panel
      title="Users"
      subtitle={`${total} account${total === 1 ? '' : 's'}`}
      action={
        <form className="row" onSubmit={search}>
          <input
            value={q}
            onChange={event => setQ(event.target.value)}
            placeholder="Search email or name"
            aria-label="Search users"
          />
          <button className="secondary-button" type="submit">
            Search
          </button>
        </form>
      }
    >
      {rows.length === 0 && <Empty>No accounts match this search.</Empty>}
      {rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map(user => (
                <tr key={user.id}>
                  <td>{user.email}</td>
                  <td>{user.full_name || '—'}</td>
                  <td>
                    <Tag>{user.role === 'ADMIN' ? 'Administrator' : 'Student'}</Tag>
                  </td>
                  <td>{user.is_active ? 'Active' : 'Disabled'}</td>
                  <td>
                    <div className="row">
                      <button
                        className="ghost-button"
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
                        className="ghost-button"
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
                        className="ghost-button"
                        disabled={busy === user.id}
                        onClick={() => {
                          if (!window.confirm(`Delete ${user.email}?`)) return
                          run(user.id, () => adminApi.deleteUser(token, user.id), 'Account deleted.')
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
