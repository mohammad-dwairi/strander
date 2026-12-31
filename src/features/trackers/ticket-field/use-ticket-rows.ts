import { namedTicket, useTrackers, useTrackersAt, useWork } from '@records/tracker'
import type { TicketRows } from './ticket-field'
import { ticketRows } from './ticket-rows'

/** The items of all trackers of a project, and which one of them the texts name, the first of these before the others. */
export const useTicketRows = (
  { workspaceId, projectId }: { workspaceId: string; projectId: string },
  texts: readonly string[]
): TicketRows => {
  const trackers = useTrackers(workspaceId, projectId)
  const ids = (trackers.data ?? []).map(({ tracker }) => tracker.id)
  const { works, error } = useWork(useTrackersAt(workspaceId, projectId, ids))
  const all = [...works.values()]
  return { rows: ticketRows(all), named: namedTicket(all, texts), error }
}
