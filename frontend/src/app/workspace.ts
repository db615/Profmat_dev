import { useApplicationsStore } from '../features/applications/store'
import { useCatalogStore } from '../features/catalog/store'
import { useChecklistsStore } from '../features/checklists/store'
import { useMatchesStore } from '../features/matches/store'
import { useOutreachStore } from '../features/outreach/store'
import { useProfessorStore } from '../features/professors/store'
import { useProfileStore } from '../features/profile/store'
import { useStrategyStore } from '../features/strategy/store'

/** Clear feature data when the signed-in session ends so users never see each other's records. */
export function resetWorkspaceStores() {
  useProfessorStore.getState().reset()
  useProfileStore.getState().reset()
  useCatalogStore.getState().reset()
  useMatchesStore.getState().reset()
  useApplicationsStore.getState().reset()
  useOutreachStore.getState().reset()
  useChecklistsStore.getState().reset()
  useStrategyStore.getState().reset()
}
