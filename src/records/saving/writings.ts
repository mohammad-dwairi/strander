import type { CommandError } from '@ipc/types/command-error'
import { createOpenRecords } from './open-records'
import { createRests } from './rests'
import { countViews } from './views'

/** How long the person rests until what they typed is saved, in milliseconds. */
export const REST = 500

/** A record that is being written. Each change makes another one. */
export interface WritingOf<Draft, Text> {
  readonly draft: Draft
  /** What the core has, and the revision it is at. */
  readonly saved: Text
  readonly revision: number
  readonly isSaving: boolean
  /** Why the last save failed. Nothing is saved after it until the person types on or tries again. */
  readonly error?: CommandError
  /** The person is done, so it ends once it is saved. */
  readonly isEnding: boolean
}

/** What differs from one kind of record to the next. */
export interface KindOfWriting<Text, Writing> {
  /** What is saved of a draft. */
  readonly textOf: (writing: Writing) => Text
  readonly isUnsaved: (writing: Writing) => boolean
  /** The codes of the refusals that typing on cannot heal: another try has to be asked for. */
  readonly held: readonly string[]
  readonly read: (id: string, writing: Writing) => Promise<{ readonly saved: Text; readonly revision: number }>
  /** Saves a text on the revision that it was written on, and gives the new one. */
  readonly save: (id: string, writing: Writing, text: Text) => Promise<number>
  /** Whether a record is as it was created, so that it goes once the person leaves it, and what deletes it then. */
  readonly untouched?: { readonly is: (writing: Writing) => boolean; readonly discard: (writing: Writing) => void }
}

/**
 * What is being written of one kind of record in the window. It saves itself: once the person rests, and at once when they
 * leave. One save of a record is under way at a time, on the revision that the one before gave. What could not be saved
 * stays here, also when its view is gone, until it is. What another view still shows, such as the other side of the page,
 * ends with that.
 */
export const createWritingsOf = <Draft, Text, Writing extends WritingOf<Draft, Text>>({
  textOf,
  isUnsaved,
  held,
  read,
  save: send,
  untouched
}: KindOfWriting<Text, Writing>) => {
  const { subscribe, tell, all, get, put, update: change } = createOpenRecords<Writing>()
  const rests = createRests(REST, (id) => void save(id))
  const views = countViews()
  const update = (id: string, by: Partial<WritingOf<Draft, Text>>) => change(id, by as Partial<Writing>)
  const isHeld = (error?: CommandError) => error !== undefined && held.includes(error.code)

  const save = async (id: string): Promise<void> => {
    rests.stop(id)
    const writing = get(id)
    if (!writing || writing.isSaving) {
      return
    }
    const canEnd = writing.isEnding && !views.has(id)
    if (canEnd && untouched?.is(writing)) {
      put(id)
      return untouched.discard(writing)
    }
    if (!isUnsaved(writing)) {
      if (canEnd) {
        put(id)
      } else if (writing.error) {
        update(id, { error: undefined })
      }
      return
    }
    if (isHeld(writing.error)) {
      return update(id, { isEnding: false })
    }
    const text = textOf(writing)
    update(id, { isSaving: true })
    try {
      const revision = await send(id, writing, text)
      // What was sent and not what came back, so that a blank the core cuts is no change.
      update(id, { isSaving: false, error: undefined, saved: text, revision })
    } catch (error) {
      return update(id, { isSaving: false, isEnding: false, error: error as CommandError })
    }
    // What was typed meanwhile waits for its own rest, unless that is over already or the person has left.
    if (!rests.has(id) || get(id)?.isEnding) {
      return save(id)
    }
  }

  return {
    subscribe,
    tell,
    all,
    get,
    save,
    update: change,

    /**
     * Opens a record to write in, or goes on with what was not saved of it. A later revision of one that is open takes
     * its place while nothing is typed that is not saved.
     */
    open: (id: string, next: Writing) => {
      const before = get(id)
      if (before) {
        const isHeldHere = before.isSaving || before.error || isUnsaved(before) || rests.has(id)
        if (isHeldHere || next.revision <= before.revision) {
          if (before.isEnding) {
            update(id, { isEnding: false })
          }
          return
        }
      }
      put(id, next)
    },

    /** Says that a view shows a record, until the function that it returns is called. */
    show: (id: string) =>
      views.show(id, () => {
        if (get(id)?.isEnding) {
          void save(id)
        }
      }),

    /** Takes what was typed. Whoever types has not left it. */
    type: (id: string, by: Partial<Writing>) => {
      change(id, { ...by, isEnding: false })
      rests.start(id)
    },

    /** Saves at once what is typed anywhere. */
    saveAll: () => [...all().keys()].forEach((id) => void save(id)),

    /** Saves what is typed and ends the writing once that is saved and no view shows it. */
    end: (id: string) => {
      update(id, { isEnding: true })
      void save(id)
    },

    /** The person leaves every view at once. */
    leaveViews: () => views.leave(),

    /** Saves again after a failure. Over a change from elsewhere it saves what is written here. */
    retry: async (id: string) => {
      const writing = get(id)
      if (!writing || writing.isSaving) {
        return
      }
      if (isHeld(writing.error)) {
        update(id, { isSaving: true })
        try {
          update(id, { ...(await read(id, writing)), isSaving: false, error: undefined })
        } catch (error) {
          return update(id, { isSaving: false, error: error as CommandError })
        }
      }
      return save(id)
    },

    /** Drops what is written in the records that are gone. */
    drop: (isGone: (id: string, writing: Writing) => boolean) => {
      for (const [id, writing] of all()) {
        if (isGone(id, writing)) {
          rests.stop(id)
          put(id)
        }
      }
    }
  }
}
