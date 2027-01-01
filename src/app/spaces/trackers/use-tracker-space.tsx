import { LinkedTickets, TicketsOfPullRequest, TrackerList, TrackersPanel } from '@features/trackers'
import { dayOf } from '@records/reminder'
import { trackerTabAt, trackerTabId } from '@records/tracker'
import { isThere, placeAt } from './place-at'
import { tabOf } from './tab-of'
import { TrackerDialogs } from './tracker-dialogs'
import { type TrackerSpaceOptions, useOpenTrackers } from './use-open-trackers'
import { viewOf } from './view-of'

/**
 * The trackers of the open project: what each part of the window shows of them. They have a panel at the left of
 * their own, and stand in the one row of tabs with everything else.
 */
export const useTrackerSpace = (options: TrackerSpaceOptions) => {
  const space = useOpenTrackers(options)
  const {
    workspaceId,
    projectId,
    openId,
    trackers,
    list,
    ask,
    newTracker,
    newTicket,
    newTicketIn,
    open,
    onOpenWindow,
    now
  } = space
  const { place, work, isOpen } = placeAt(space, openId)
  return {
    viewOf: (id?: string) => viewOf(space, id),
    isCovered: ask !== undefined,
    /** Whether the tab with that id is of a tracker or a ticket that is gone, as far as it was read. */
    isGone: (id: string) => {
      const place = trackerTabAt(id)
      return place !== undefined && !isThere(space, place)
    },
    /** The tab with that id, or nothing for a tab of anything else, or of what is gone. */
    tab: (id: string) => tabOf(space, id),

    panel: (onHide: () => void) => (
      <TrackersPanel
        trackers={list}
        today={dayOf(now)}
        error={trackers.error}
        onRetry={() => void trackers.refetch()}
        work={isOpen ? work : undefined}
        openTrackerId={isOpen ? place?.trackerId : undefined}
        openTicketId={isOpen ? place?.ticketId : undefined}
        onOpen={open}
        onOpenWindow={(trackerId) => onOpenWindow(trackerTabId({ trackerId }))}
        onNew={newTracker}
        onNewEpic={() => newTicket('epic')}
        onHide={onHide}
      />
    ),

    /** The tickets that are linked to an item, for its details. */
    linkedTo: (itemId: string) =>
      projectId && <LinkedTickets workspaceId={workspaceId} projectId={projectId} itemId={itemId} onOpen={open} />,

    /** The tickets that are linked to a pull request, for its page. */
    linkedToPull: (codebaseId: string, number: number) =>
      projectId &&
      list && (
        <TicketsOfPullRequest
          codebase={{ workspaceId, projectId, id: codebaseId }}
          number={number}
          trackers={list.map(({ tracker }) => ({ workspaceId, projectId, id: tracker.id }))}
          onOpen={open}
        />
      ),

    all: list,

    newTracker,
    newTicketIn,

    list: <TrackerList trackers={list} today={dayOf(now)} onOpen={open} onNew={newTracker} />,

    dialogs: <TrackerDialogs space={space} />
  }
}

export type TrackerSpace = ReturnType<typeof useTrackerSpace>
