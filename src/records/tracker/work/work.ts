import { grouped } from '@components/grouped'
import type { Board } from '@ipc/types/board'
import type { Column } from '@ipc/types/column'
import type { Sprint } from '@ipc/types/sprint'
import type { TicketSummary } from '@ipc/types/ticket-summary'

/** Whether it is on the board and in the backlog itself: an epic goes over many, and a subtask is in its ticket. */
export const isWork = ({ kind }: TicketSummary) => kind !== 'epic' && kind !== 'subtask'

const sum = (numbers: readonly number[]) => numbers.reduce((all, one) => all + one, 0)

export const pointsOf = (tickets: readonly TicketSummary[]) => sum(tickets.map(({ points }) => points ?? 0))

/** A tracker as its views ask for it. */
export type Work = ReturnType<typeof workOf>

/** Makes the questions of the views about a tracker short, and each answer quick for one with thousands of tickets. */
export const workOf = ({ tracker, sprints, tickets }: Board) => {
  const { columns } = tracker
  const columnById = new Map(columns.map((column) => [column.id, column]))
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]))
  const sprintById = new Map(sprints.map((sprint) => [sprint.id, sprint]))
  const parts = grouped(tickets, ({ parentId }) => parentId)
  const open = sprints.filter(({ state }) => state !== 'finished')

  const columnOf = ({ columnId }: TicketSummary) => columnById.get(columnId) ?? columns[0]
  const firstDoing = columns.find(({ meaning }) => meaning === 'doing')
  const isDone = (ticket: TicketSummary) => columnOf(ticket).meaning === 'done'

  return {
    tracker,
    columns,
    tickets,
    /** Everything that is on the board or in the backlog, in the order of the person. */
    work: tickets.filter(isWork),
    epics: tickets.filter(({ kind }) => kind === 'epic'),
    /** Every label that something has, by its name. */
    labels: [...new Set(tickets.flatMap(({ labels }) => labels))].toSorted((a, b) => a.localeCompare(b)),
    /** Nothing while the tracker uses no sprints, whatever it has from before. */
    running: tracker.details.usesSprints ? open.find(({ state }) => state === 'running') : undefined,
    /** The sprint that runs and the ones that are planned, the oldest first. */
    openSprints: open,
    planned: open.filter(({ state }) => state === 'planned'),
    /** The last one first. */
    finished: sprints.filter(({ state }) => state === 'finished').toReversed(),

    ticket: (id?: string | null) => (id ? byId.get(id) : undefined),
    keyOf: ({ number }: TicketSummary) => `${tracker.key}-${number}`,
    columnOf,
    /** Whether a column is under way and not the first that is, as one for reviews. */
    isFurther: ({ id, meaning }: Column) => meaning === 'doing' && id !== firstDoing?.id,
    isDone,
    /** The subtasks of a ticket, or the tickets of an epic. */
    partsOf: ({ id }: TicketSummary) => parts.get(id) ?? [],
    epicOf: (ticket: TicketSummary) => (isWork(ticket) && ticket.parentId ? byId.get(ticket.parentId) : undefined),
    /** The sprint that it is in, unless that one is finished: what was not done in it waits in the backlog again. */
    sprintOf: ({ sprintId }: TicketSummary): Sprint | undefined => {
      const sprint = sprintId ? sprintById.get(sprintId) : undefined
      return sprint?.state === 'finished' ? undefined : sprint
    },
    /** The first column that means the same, which is where a box that is ticked puts a subtask. */
    columnFor: (meaning: Column['meaning']) => columns.find((column) => column.meaning === meaning) ?? columns[0]
  }
}

/** What has to be done for a ticket: what is in an epic, or itself. Without a ticket it is all that is in a tracker. */
export const workIn = (work: Work, ticket?: TicketSummary) => {
  if (!ticket) {
    return work.work
  }
  const parts = ticket.kind === 'epic' ? work.partsOf(ticket) : []
  return parts.length > 0 ? parts : [ticket]
}

/** How much of some work is done. */
export const progressOf = ({ isDone }: Work, tickets: readonly TicketSummary[]) => ({
  done: tickets.filter(isDone).length,
  count: tickets.length
})

/** The ticket whose key stands in one of the texts, such as `pay-12` in the name of a branch. An earlier text goes first. */
export const namedTicket = (works: readonly Work[], texts: readonly string[]) => {
  for (const text of texts) {
    for (const [, key, number] of text.matchAll(/(?<![a-z0-9])([a-z][a-z0-9]*)-(\d+)(?![a-z0-9])/gi)) {
      const work = works.find(({ tracker }) => tracker.key === key.toUpperCase())
      const ticket = work?.tickets.find((one) => one.number === Number(number))
      if (work && ticket) {
        return { trackerId: work.tracker.id, ticketId: ticket.id }
      }
    }
  }
  return undefined
}

/** The tickets with every word in their key or their title. */
export const found = ({ keyOf }: Work, tickets: readonly TicketSummary[], words: string) => {
  const all = words.toLowerCase().split(/\s+/).filter(Boolean)
  if (all.length === 0) {
    return tickets
  }
  return tickets.filter((ticket) => {
    const text = `${keyOf(ticket)} ${ticket.title}`.toLowerCase()
    return all.every((word) => text.includes(word))
  })
}
