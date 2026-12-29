import type { Ticket } from '@ipc/types/ticket'
import type { TicketChange } from '@ipc/types/ticket-change'
import type { TicketText } from '@ipc/types/ticket-text'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { createWritingsOf, type WritingOf } from '@records/saving'

/** The title and the description of a ticket that is being written. */
export interface TicketWriting extends WritingOf<TicketText, TicketText> {
  readonly tracker: TrackerAt
}

interface Core {
  readonly read: (tracker: TrackerAt, id: string) => Promise<Ticket>
  readonly save: (change: TicketChange) => Promise<Ticket>
}

/** What is saved of a draft. A ticket whose title is cleared keeps the last one. */
const textOf = ({ draft, saved }: TicketWriting): TicketText => ({
  title: draft.title.trim() || saved.title,
  description: draft.description
})

export const isTicketUnsaved = (writing: TicketWriting) => {
  const { title, description } = textOf(writing)
  const { saved } = writing
  return title !== saved.title || description !== saved.description
}

const textFrom = ({ summary, description }: Ticket): TicketText => ({
  title: summary.title,
  description
})

/** What is being written in the tickets of the window, with the comments that were not sent. */
export const createTicketWritings = (core: Core) => {
  const { subscribe, tell, all, get, open, show, type, saveAll, end, retry, drop } = createWritingsOf<
    TicketText,
    TicketText,
    TicketWriting
  >({
    textOf,
    isUnsaved: isTicketUnsaved,
    held: ['ticket.changed', 'ticket.not-found'],
    read: async (id, { tracker }) => {
      const ticket = await core.read(tracker, id)
      return { saved: textFrom(ticket), revision: ticket.summary.revision }
    },
    save: async (id, { tracker, revision }, text) => (await core.save({ tracker, id, revision, text })).summary.revision
  })
  let comments: ReadonlyMap<string, string> = new Map()

  return {
    subscribe,
    all,
    show,
    saveAll,
    end,
    retry,

    /** Opens a ticket to write in, or goes on with what was not saved of it. */
    open: (tracker: TrackerAt, ticket: Ticket) => {
      const text = textFrom(ticket)
      const { id, revision } = ticket.summary
      open(id, { tracker, draft: text, saved: text, revision, isSaving: false, isEnding: false })
    },

    change: (id: string, draft: Partial<TicketText>) => {
      const writing = get(id)
      if (writing) {
        type(id, { draft: { ...writing.draft, ...draft } })
      }
    },

    /** Drops what is written in a ticket that was deleted, or in every ticket of a deleted tracker or project. */
    drop: (deleted: string) => drop((id, { tracker }) => [id, tracker.id, tracker.projectId].includes(deleted)),

    /** The comments that are typed and not sent, by their tickets. */
    comments: () => comments,

    comment: (id: string, text: string) => {
      const next = new Map(comments)
      if (text) {
        next.set(id, text)
      } else {
        next.delete(id)
      }
      comments = next
      tell()
    }
  }
}

export type TicketWritings = ReturnType<typeof createTicketWritings>
