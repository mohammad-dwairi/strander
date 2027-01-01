import type { FC } from 'react'

import { DeleteTicket, NewTicket, NewTracker } from '@features/trackers'
import { trackerTabId } from '@records/tracker'
import { placeAt } from './place-at'
import type { OpenTrackers } from './use-open-trackers'

export interface TrackerDialogsProps {
  readonly space: OpenTrackers
}

/** The dialogs of the trackers: a new one, a new ticket, and the question before a ticket is deleted. */
export const TrackerDialogs: FC<TrackerDialogsProps> = ({ space }) => {
  const { workspaceId, projectId, openId, works, views, writings, ask, close, open, setView, onClose } = space
  const elsewhereId = ask?.do === 'new-ticket' ? ask.trackerId : undefined
  const { at, isPage } = placeAt(space, elsewhereId ? trackerTabId({ trackerId: elsewhereId }) : openId)
  if (!ask || !projectId) {
    return null
  }
  if (ask.do === 'new-tracker') {
    return (
      <NewTracker
        workspaceId={workspaceId}
        projectId={projectId}
        onCreated={({ id }) => {
          close()
          open(id)
        }}
        onClose={close}
      />
    )
  }
  if (ask.do === 'new-ticket') {
    return (
      at && (
        <NewTicket
          at={at}
          kind={ask.kind}
          properties={ask.properties}
          description={ask.description}
          onCreated={(id) => {
            close()
            // It is shown where the person is: beside the board, or in a tab.
            if (isPage || elsewhereId) {
              open(at.id, id)
            } else {
              setView(at.id, { besideId: id })
            }
          }}
          onClose={close}
        />
      )
    )
  }
  // It can be of the tracker on the other side, whose open ticket stays in sight.
  const { trackerId } = ask
  const work = works.get(trackerId)
  const ticket = work?.ticket(ask.id)
  if (!work || !ticket) {
    return null
  }
  return (
    <DeleteTicket
      at={{ workspaceId, projectId, id: trackerId }}
      work={work}
      ticket={ticket}
      onDeleted={() => {
        writings.drop(ticket.id)
        close()
        onClose([trackerTabId({ trackerId, ticketId: ticket.id })])
        if (views[trackerId]?.besideId === ticket.id) {
          setView(trackerId, { besideId: undefined })
        }
      }}
      onClose={close}
    />
  )
}
