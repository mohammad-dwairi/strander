import type { FC } from 'react'

import { Failure } from '@app/shell'
import { TicketPage, TrackerPage } from '@features/trackers'
import { trackerTabAt, trackerTabId } from '@records/tracker'
import type { PlaceInTrackers } from './place-at'
import type { OpenTrackers } from './use-open-trackers'

export interface OpenTrackerProps {
  readonly space: OpenTrackers
  readonly at: PlaceInTrackers
}

/** The page of a tracker or of one of its tickets. */
export const OpenTracker: FC<OpenTrackerProps> = ({ space, at }) => {
  const { tabs, error, onRetry, now, pulls, writings, pinsOf, setView, newTicket, askToDelete, open } = space
  const { place, work, ticket, view, shared } = at
  if (!place) {
    return null
  }
  const { trackerId } = place
  return (
    <>
      {!work && <Failure error={error} onRetry={onRetry} />}
      {shared && !place.ticketId && (
        <TrackerPage
          key={trackerId}
          pins={pinsOf(trackerId)}
          at={shared.tracker}
          work={shared.work}
          view={view}
          onView={(change) => setView(trackerId, change)}
          now={now}
          pulls={pulls}
          onOpenTab={(id) => open(trackerId, id)}
          onOpenWindow={() => space.onOpenWindow(trackerTabId({ trackerId }))}
          onNew={(properties) => newTicket('task', properties)}
          onDelete={({ id }) => askToDelete(trackerId, id)}
          onDeleted={() => {
            writings.drop(trackerId)
            space.onClose(tabs.filter((id) => trackerTabAt(id)?.trackerId === trackerId))
          }}
        />
      )}
      {shared && ticket && (
        <TicketPage
          key={ticket.id}
          {...shared}
          summary={ticket}
          onOpen={(id) => open(trackerId, id)}
          onOpenTracker={() => open(trackerId)}
          onDelete={() => askToDelete(trackerId, ticket.id)}
        />
      )}
    </>
  )
}
