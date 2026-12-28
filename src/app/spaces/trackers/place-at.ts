import { firstView, trackerTabAt } from '@records/tracker'
import type { OpenTrackers } from './use-open-trackers'

export type PlaceInTrackers = ReturnType<typeof placeAt>

/** What is known of the tracker or the ticket whose tab has that id. */
export const placeAt = (space: OpenTrackers, id?: string) => {
  const { workspaceId, projectId, list, known, works, views, now, writings, items, pulls, onOpen } = space
  const place = trackerTabAt(id)
  const work = place && works.get(place.trackerId)
  const ticket = work?.ticket(place?.ticketId)
  // One that is gone has no page. Until it is read, nothing is known of it.
  const isOpen =
    place !== undefined && (!list || known.has(place.trackerId)) && (!place.ticketId || !work || ticket !== undefined)
  const at = projectId && place ? { workspaceId, projectId, id: place.trackerId } : undefined
  const view = (place && views[place.trackerId]) ?? firstView
  const isPage = isOpen && place.ticketId !== undefined
  return {
    place,
    work,
    ticket,
    isOpen,
    at,
    view,
    /** Whether a ticket has the page. */
    isPage,
    /** The ticket that is open beside its board. */
    beside: isOpen && !isPage ? work?.ticket(view.besideId) : undefined,
    /** What every view of a ticket takes. */
    shared: at && work && { tracker: at, work, now, writings, items, onOpenItem: onOpen, pulls }
  }
}
