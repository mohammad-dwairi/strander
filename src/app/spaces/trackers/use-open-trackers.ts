import { type ReactNode, useState } from 'react'

import type { Codebase } from '@ipc/types/codebase'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { TicketKind } from '@ipc/types/ticket-kind'
import type { TicketProperty } from '@ipc/types/ticket-property'
import { askedOf, linkedPulls, pullRequestTabId, useLinkedPulls } from '@records/pull-request'
import {
  firstView,
  type TicketWritings,
  trackerTabAt,
  trackerTabId,
  type TrackerView,
  useTrackers,
  useTrackersAt,
  useWork
} from '@records/tracker'

export interface TrackerSpaceOptions {
  readonly workspaceId: string
  /** The project on screen. Only a project has trackers. */
  readonly projectId?: string
  /** Every tab of the project. */
  readonly tabs: readonly string[]
  /** The ones on screen, one of each side of the page, and the one of them that is in use. */
  readonly shownIds: readonly string[]
  readonly openId?: string
  readonly items: readonly ItemSummary[]
  /** Those of the project. */
  readonly codebases?: readonly Codebase[]
  readonly writings: TicketWritings
  readonly now: Date
  /** What the menu of a tracker offers to pin it to a home page. */
  readonly pinsOf: (id: string) => ReactNode
  /** The questions whose answers a ticket waits for. */
  readonly questionsOf: (ticketId: string) => ReactNode
  /** Goes to a tab, of a tracker, of a ticket or of an item. */
  readonly onOpen: (id: string) => void
  /** Opens a tab in another window too. */
  readonly onOpenWindow: (id: string) => void
  readonly onClose: (ids: readonly string[]) => void
}

/** What a dialog asks for. */
type Ask =
  | { readonly do: 'new-tracker' }
  | {
      readonly do: 'new-ticket'
      readonly kind: TicketKind
      readonly properties: readonly TicketProperty[]
      /** The tracker that it is for, when that is not the one on screen. */
      readonly trackerId?: string
      readonly description?: string
    }
  | {
      readonly do: 'delete-ticket'
      readonly trackerId: string
      readonly id: string
    }

export type OpenTrackers = ReturnType<typeof useOpenTrackers>

/** What is known of the trackers of the open project, and of what the person does in them. */
export const useOpenTrackers = (options: TrackerSpaceOptions) => {
  const { workspaceId, projectId, tabs, shownIds, codebases = [], onOpen } = options
  const trackers = useTrackers(workspaceId, projectId)
  const [views, setViews] = useState<Readonly<Record<string, TrackerView>>>({})
  const [ask, setAsk] = useState<Ask>()
  const known = new Set(trackers.data?.map(({ tracker }) => tracker.id))
  const ids = [...new Set(tabs.flatMap((id) => trackerTabAt(id)?.trackerId ?? []))]
  const { works, error, onRetry } = useWork(
    useTrackersAt(
      workspaceId,
      projectId,
      ids.filter((id) => known.has(id))
    )
  )
  // Of the trackers on screen alone, because GitHub is asked for it.
  const shown = new Set(shownIds.map((id) => trackerTabAt(id)?.trackerId))
  const links = [...shown].flatMap((id) => (id && works.get(id)?.tickets.flatMap((one) => one.pullRequests)) || [])
  const pulls = linkedPulls(codebases, useLinkedPulls(workspaceId, projectId, askedOf(codebases, links)), (link) =>
    onOpen(pullRequestTabId(link))
  )
  return {
    ...options,
    trackers,
    list: trackers.data,
    known,
    works,
    /** Why one of them could not be read. */
    error,
    onRetry,
    pulls,
    views,
    setView: (trackerId: string, change: Partial<TrackerView>) =>
      setViews((all) => ({ ...all, [trackerId]: { ...(all[trackerId] ?? firstView), ...change } })),
    ask,
    close: () => setAsk(undefined),
    newTracker: () => setAsk({ do: 'new-tracker' }),
    newTicket: (kind: TicketKind, properties: readonly TicketProperty[] = []) =>
      setAsk({ do: 'new-ticket', kind, properties }),
    /** Asks for a ticket of a tracker that is not on screen, with something said in it already. */
    newTicketIn: (trackerId: string, description: string) =>
      setAsk({ do: 'new-ticket', kind: 'task', properties: [], trackerId, description }),
    askToDelete: (trackerId: string, id: string) => setAsk({ do: 'delete-ticket', trackerId, id }),
    open: (trackerId: string, ticketId?: string) => onOpen(trackerTabId({ trackerId, ticketId }))
  }
}
