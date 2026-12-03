import { useEffect } from 'react'
import { ShieldCheck } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { PageHeader } from '../../components/ui'
import { adminNavItems, adminPaths, adminSectionForPath } from './adminNavigation'

export function AdminLayout() {
  const location = useLocation()
  const section = adminSectionForPath(location.pathname)
  const current = adminNavItems.find(item => item.id === section)

  useEffect(() => {
    document.title = `${current?.label || 'Administration'} · PROFMAT`
  }, [current])

  return (
    <div className="stack">
      <PageHeader
        index={<><ShieldCheck size={12} aria-hidden="true" /> 10 / Operations</>}
        title="Administration"
        description="Accounts, catalog records, and home-page content. Changes apply immediately; hidden professors leave student search and matching."
      />

      <nav className="admin-tabs" aria-label="Administration sections">
        {adminNavItems.map(item => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.id}
              to={adminPaths[item.id]}
              end={item.id === 'overview'}
              className={({ isActive }) => `admin-tab ${isActive ? 'active' : ''}`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <Outlet />
    </div>
  )
}
