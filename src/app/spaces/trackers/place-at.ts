import { firstView, trackerTabAt } from '@records/tracker'
import type { OpenTrackers } from './use-open-trackers'

type Place = NonNullable<ReturnType<typeof trackerTabAt>>

/** Whether a tracker, or a ticket of it, is there. One that is gone has no page. Until it is read, nothing is known of it. */
export const isThere = ({ list, known, works }: OpenTrackers, { trackerId, ticketId }: Place) => {
  const work = works.get(trackerId)
  return (!list || known.has(trackerId)) && (!ticketId || !work || work.ticket(ticketId) !== undefined)
}

export type PlaceInTrackers = ReturnType<typeof placeAt>

/** What is known of the tracker or the ticket whose tab has that id. */
export const placeAt = (space: OpenTrackers, id?: string) => {
  const { workspaceId, projectId, works, views, now, writings, items, pulls, questionsOf, onOpen } = space
  const place = trackerTabAt(id)
  const work = place && works.get(place.trackerId)
  const ticket = work?.ticket(place?.ticketId)
  const isOpen = place !== undefined && isThere(space, place)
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
    shared: at && work && { tracker: at, work, now, writings, items, onOpenItem: onOpen, pulls, questionsOf }
  }
}
