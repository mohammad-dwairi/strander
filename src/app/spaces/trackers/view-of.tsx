import { startOf, TicketBeside, TicketDetails } from '@features/trackers'
import { OpenTracker } from './open-tracker'
import { placeAt, type PlaceInTrackers } from './place-at'
import type { OpenTrackers } from './use-open-trackers'

/** The way to what is on screen, from the tracker. */
const wayTo = ({ isOpen, work, ticket }: PlaceInTrackers) =>
  isOpen && work ? [work.tracker.details.name, ...(ticket ? [`${work.keyOf(ticket)} ${ticket.title}`] : [])] : undefined

/** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
export const viewOf = (space: OpenTrackers, id?: string) => {
  const { setView, newTicket, askToDelete, open } = space
  const at = placeAt(space, id)
  const { place, work, ticket, isOpen, view, isPage, beside, shared } = at
  return {
    /** Whether a tracker or one of its tickets is on screen. */
    isOpen,
    /** The ticket on screen, or else the tracker. */
    recordId: isOpen && place ? (place.ticketId ?? beside?.id ?? place.trackerId) : undefined,
    /** Asks for a new item of the tracker on screen, or nothing while none is. */
    onNew: isOpen && work ? () => newTicket('task', isPage ? [] : startOf(work, view)) : undefined,
    /** The way to what is on screen, from the tracker. */
    way: wayTo(at),

    page: isOpen && <OpenTracker space={space} at={at} />,

    /** The ticket that is open beside the board. */
    beside: shared && beside && (
      <TicketBeside
        {...shared}
        summary={beside}
        onOpen={(id) => setView(shared.tracker.id, { besideId: id })}
        onOpenTab={() => {
          setView(shared.tracker.id, { besideId: undefined })
          open(shared.tracker.id, beside.id)
        }}
        onDelete={() => askToDelete(shared.tracker.id, beside.id)}
        onClose={() => setView(shared.tracker.id, { besideId: undefined })}
      />
    ),

    /** What is known of the ticket that has the page. */
    details:
      shared && ticket
        ? (onHide: () => void) => (
            <TicketDetails
              key={ticket.id}
              {...shared}
              summary={ticket}
              onOpen={(id) => open(shared.tracker.id, id)}
              onHide={onHide}
            />
          )
        : undefined
  }
}
