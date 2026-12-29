import { trackerTabAt } from '@records/tracker'
import type { OpenTrackers } from './use-open-trackers'

/** Whether the tab with that id is of a tracker or a ticket that is gone, as far as it was read. */
export const isGone = ({ list, known, works }: OpenTrackers, id: string) => {
  const place = trackerTabAt(id)
  if (!place || !list) {
    return false
  }
  const { trackerId, ticketId } = place
  const work = works.get(trackerId)
  return !known.has(trackerId) || (ticketId !== undefined && work !== undefined && work.ticket(ticketId) === undefined)
}
