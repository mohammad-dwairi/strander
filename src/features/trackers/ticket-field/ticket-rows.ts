import type { Work } from '@records/tracker'

/** The items of some trackers to find one among, the ones that are not done first. */
export const ticketRows = (works: Iterable<Work>) => {
  const rows = [...works].flatMap((work) =>
    work.tickets.map((ticket) => ({
      id: ticket.id,
      name: `${work.keyOf(ticket)} ${ticket.title}`,
      kind: ticket.kind,
      trackerId: work.tracker.id,
      isDone: work.isDone(ticket)
    }))
  )
  return [...rows.filter(({ isDone }) => !isDone), ...rows.filter(({ isDone }) => isDone)]
}
