import type { TicketProperty } from '@ipc/types/ticket-property'
import { isBoard, type TrackerView, type Work } from '@records/tracker'

/** What a new item starts with where the person looks: on the board of a sprint it is in that one. */
export const startOf = (work: Work, view: TrackerView): readonly TicketProperty[] =>
  work.tracker.details.usesSprints && work.running && isBoard(view, work)
    ? [{ name: 'sprint', value: work.running.id }]
    : []
