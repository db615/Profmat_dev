import {
  Building2,
  CheckCircle2,
  FileText,
  Globe2,
  LayoutDashboard,
  Mail,
  Route,
  Search,
  ShieldCheck,
  Target,
  UserRound,
} from 'lucide-react'

export type Tab =
  | 'dashboard'
  | 'professors'
  | 'universities'
  | 'matches'
  | 'applications'
  | 'outreach'
  | 'checklists'
  | 'strategy'
  | 'profile'
  | 'countries'
  | 'admin'

export type NavGroup = 'Workspace' | 'Pipeline' | 'Record' | 'Operations'

export const paths: Record<Tab, string> = {
  dashboard: '/desk',
  professors: '/professors',
  universities: '/universities',
  matches: '/matches',
  applications: '/applications',
  outreach: '/outreach',
  checklists: '/checklists',
  strategy: '/strategy',
  profile: '/profile',
  countries: '/countries',
  admin: '/admin',
}

export const navItems: { id: Tab; label: string; icon: any; group: NavGroup; adminOnly?: boolean }[] = [
  { id: 'dashboard', label: 'Desk', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'professors', label: 'Professors', icon: Search, group: 'Workspace' },
  { id: 'universities', label: 'Universities', icon: Building2, group: 'Workspace' },
  { id: 'matches', label: 'Matches', icon: Target, group: 'Workspace' },
  { id: 'applications', label: 'Applications', icon: FileText, group: 'Pipeline' },
  { id: 'outreach', label: 'Outreach', icon: Mail, group: 'Pipeline' },
  { id: 'checklists', label: 'Checklists', icon: CheckCircle2, group: 'Pipeline' },
  { id: 'strategy', label: 'Strategy', icon: Route, group: 'Pipeline' },
  { id: 'profile', label: 'Profile', icon: UserRound, group: 'Record' },
  { id: 'countries', label: 'Countries', icon: Globe2, group: 'Record' },
  { id: 'admin', label: 'Administration', icon: ShieldCheck, group: 'Operations', adminOnly: true },
]

/** Which nav entry owns the current address, including nested record routes. */
export function tabForPath(pathname: string): Tab | null {
  if (pathname === '/' || pathname === '') return null
  const item = navItems.find(
    entry => pathname === paths[entry.id] || pathname.startsWith(`${paths[entry.id]}/`),
  )
  return item?.id ?? null
}
