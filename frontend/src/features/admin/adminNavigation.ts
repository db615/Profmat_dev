import { BookOpen, GraduationCap, LayoutDashboard, Newspaper, Users } from 'lucide-react'

export type AdminSection = 'overview' | 'users' | 'professors' | 'catalog' | 'content'

export const adminPaths: Record<AdminSection, string> = {
  overview: '/admin',
  users: '/admin/users',
  professors: '/admin/professors',
  catalog: '/admin/catalog',
  content: '/admin/content',
}

export const adminNavItems: {
  id: AdminSection
  label: string
  description: string
  icon: any
}[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'At-a-glance totals and shortcuts to every admin area.',
    icon: LayoutDashboard,
  },
  {
    id: 'users',
    label: 'Users',
    description: 'Accounts, roles, access, and deletion.',
    icon: Users,
  },
  {
    id: 'professors',
    label: 'Professors',
    description: 'Verify, hide, archive, and delete professor records.',
    icon: GraduationCap,
  },
  {
    id: 'catalog',
    label: 'Catalog',
    description: 'Countries, universities, programmes, funding, visas, and research details.',
    icon: BookOpen,
  },
  {
    id: 'content',
    label: 'Content',
    description: 'News, advertisements, information notices, and opportunities.',
    icon: Newspaper,
  },
]

export function adminSectionForPath(pathname: string): AdminSection {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return adminNavItems.find(item => adminPaths[item.id] === normalized)?.id ?? 'overview'
}
