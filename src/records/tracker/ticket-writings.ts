import type { CommandError } from '@ipc/types/command-error'
import type { Ticket } from '@ipc/types/ticket'
import type { TicketChange } from '@ipc/types/ticket-change'
import type { TicketText } from '@ipc/types/ticket-text'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { countViews } from '@records/saving'

/** How long the person rests until what they typed is saved, in milliseconds. */
export const REST = 500

/** The title and the description of a ticket that is being written. Each change makes another one. */
export interface TicketWriting {
  readonly tracker: TrackerAt
  readonly draft: TicketText
  /** What the core has, and the revision it is at. */
  readonly saved: TicketText
  readonly revision: number
  readonly isSaving: boolean
  /** Why the last save failed. Nothing is saved after it until the person types on or tries again. */
  readonly error?: CommandError
  /** The person is done, so it ends once it is saved. */
  readonly isEnding: boolean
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

/** Two refusals that typing on cannot heal: another try has to be asked for. */
const isHeld = (error?: CommandError) => error?.code === 'ticket.changed' || error?.code === 'ticket.not-found'

const textFrom = ({ summary, description }: Ticket): TicketText => ({
  title: summary.title,
  description
})

/**
 * What is being written in the tickets of the window. It saves itself: once the person rests, and at once when they
 * leave. One save of a ticket is under way at a time, on the revision that the one before gave. What could not be saved
 * stays here, also when its view is gone, and so does a comment that was not sent. What another view still shows, such as
 * the other side of the page, ends with that.
 */
export const createTicketWritings = (core: Core) => {
  let all: ReadonlyMap<string, TicketWriting> = new Map()
  let comments: ReadonlyMap<string, string> = new Map()
  const listeners = new Set<() => void>()
  const rests = new Map<string, ReturnType<typeof setTimeout>>()
  const views = countViews()
  const tell = () => listeners.forEach((listener) => listener())

  const put = (id: string, writing?: TicketWriting) => {
    const next = new Map(all)
    if (writing) {
      next.set(id, writing)
    } else {
      next.delete(id)
    }
    all = next
    tell()
  }

  const update = (id: string, change: Partial<TicketWriting>) => {
    const writing = all.get(id)
    if (writing) {
      put(id, { ...writing, ...change })
    }
  }

  const save = async (id: string): Promise<void> => {
    clearTimeout(rests.get(id))
    rests.delete(id)
    const writing = all.get(id)
    if (!writing || writing.isSaving) {
      return
    }
    if (!isTicketUnsaved(writing)) {
      if (writing.isEnding && !views.has(id)) {
        put(id)
      } else if (writing.error) {
        update(id, { error: undefined })
      }
      return
    }
    if (isHeld(writing.error)) {
      return update(id, { isEnding: false })
    }
    const { tracker, revision } = writing
    const text = textOf(writing)
    update(id, { isSaving: true })
    try {
      const ticket = await core.save({ tracker, id, revision, text })
      update(id, {
        isSaving: false,
        error: undefined,
        // What was sent and not what came back, so that a blank the core cuts is no change.
        saved: text,
        revision: ticket.summary.revision
      })
    } catch (error) {
      return update(id, {
        isSaving: false,
        isEnding: false,
        error: error as CommandError
      })
    }
    // What was typed meanwhile waits for its own rest, unless that is over already or the person has left.
    if (!rests.has(id) || all.get(id)?.isEnding) {
      return save(id)
    }
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    all: () => all,

    /**
     * Opens a ticket to write in, or goes on with what was not saved of it. A later revision of one that is open takes
     * its place while nothing is typed that is not saved.
     */
    open: (tracker: TrackerAt, ticket: Ticket) => {
      const { id, revision } = ticket.summary
      const before = all.get(id)
      if (before) {
        const isHeldHere = before.isSaving || before.error || isTicketUnsaved(before) || rests.has(id)
        if (isHeldHere || revision <= before.revision) {
          if (before.isEnding) {
            update(id, { isEnding: false })
          }
          return
        }
      }
      const text = textFrom(ticket)
      put(id, {
        tracker,
        draft: text,
        saved: text,
        revision,
        isSaving: false,
        isEnding: false
      })
    },

    /** Says that a view shows a ticket, until the function that it returns is called. */
    show: (id: string) =>
      views.show(id, () => {
        if (all.get(id)?.isEnding) {
          void save(id)
        }
      }),

    change: (id: string, draft: Partial<TicketText>) => {
      const writing = all.get(id)
      if (!writing) {
        return
      }
      // Whoever types has not left it.
      update(id, { draft: { ...writing.draft, ...draft }, isEnding: false })
      clearTimeout(rests.get(id))
      rests.set(
        id,
        setTimeout(() => void save(id), REST)
      )
    },

    /** Saves at once what is typed anywhere. */
    saveAll: () => [...all.keys()].forEach((id) => void save(id)),

    /** Saves what is typed in a ticket and ends its writing once that is saved. */
    end: (id: string) => {
      update(id, { isEnding: true })
      void save(id)
    },

    /** Saves again after a failure. Over a change from elsewhere it saves what is written here. */
    retry: async (id: string) => {
      const writing = all.get(id)
      if (!writing || writing.isSaving) {
        return
      }
      if (isHeld(writing.error)) {
        update(id, { isSaving: true })
        try {
          const ticket = await core.read(writing.tracker, id)
          update(id, {
            revision: ticket.summary.revision,
            saved: textFrom(ticket),
            isSaving: false,
            error: undefined
          })
        } catch (error) {
          return update(id, { isSaving: false, error: error as CommandError })
        }
      }
      return save(id)
    },

    /** Drops what is written in a ticket that was deleted, or in every ticket of a deleted tracker or project. */
    drop: (deleted: string) => {
      for (const [id, { tracker }] of all) {
        if ([id, tracker.id, tracker.projectId].includes(deleted)) {
          clearTimeout(rests.get(id))
          rests.delete(id)
          put(id)
        }
      }
    },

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
