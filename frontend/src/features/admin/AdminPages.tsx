import { useNoticeStore, useToken } from '../../app/store'
import { CatalogPanel } from './CatalogPanel'
import { ContentPanel } from './ContentPanel'
import { ProfessorsPanel } from './ProfessorsPanel'
import { UsersPanel } from './UsersPanel'

function useAdminFeedback() {
  return {
    token: useToken(),
    show: useNoticeStore(state => state.show),
    err: useNoticeStore(state => state.fail),
  }
}

export function AdminUsersPage() {
  const { token, show, err } = useAdminFeedback()
  return <UsersPanel token={token} show={show} err={err} />
}

export function AdminProfessorsPage() {
  const { token, show, err } = useAdminFeedback()
  return <ProfessorsPanel token={token} show={show} err={err} />
}

export function AdminCatalogPage() {
  const { token, show, err } = useAdminFeedback()
  return <CatalogPanel token={token} show={show} err={err} />
}

export function AdminContentPage() {
  const { token, show, err } = useAdminFeedback()
  return <ContentPanel token={token} show={show} err={err} />
}
