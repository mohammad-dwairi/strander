import type { CommandError } from '@ipc/types/command-error'
import type { Item } from '@ipc/types/item'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemDeletion } from '@ipc/types/item-deletion'
import type { ItemDetails } from '@ipc/types/item-details'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { countViews } from '@records/saving'
import { detailsOf, draftOf } from './draft'
import { isUntouchedScratch } from './draft-names'
import type { Draft } from './draft-types'

/** How long the person rests until what they typed is saved, in milliseconds. */
export const REST = 500

/** An item that is being written. Each change makes another one. */
export interface Writing {
  readonly place: ItemOfPlace
  readonly draft: Draft
  /** What the core has, and the revision it is at. */
  readonly saved: ItemDetails
  readonly revision: number
  readonly isSaving: boolean
  /** Why the last save failed. Nothing is saved after it until the person types on or tries again. */
  readonly error?: CommandError
  /** The person is done, so it ends once it is saved. */
  readonly isEnding: boolean
  /** Whether anything was typed since it was opened. */
  readonly isChanged: boolean
}

interface Core {
  readonly read: (place: ItemOfPlace) => Promise<Item>
  readonly save: (change: ItemChange) => Promise<Item>
  /** Deletes a scratch that was left as it was created. A failure leaves it where it is. */
  readonly discard: (scratch: ItemDeletion) => void
}

export const isUnsaved = ({ draft, saved }: Writing) =>
  JSON.stringify(detailsOf(draft, saved.title)) !== JSON.stringify(saved)

/** Two refusals that typing on cannot heal: another try has to be asked for. */
const isHeld = (error?: CommandError) => error?.code === 'item.changed' || error?.code === 'item.not-found'

/**
 * What is being written in the window. It saves itself: once the person rests, and at once when they leave. One save of
 * an item is under way at a time, on the revision that the one before gave. What could not be saved stays here, also
 * when its view is gone, until it is. A scratch with no word in it and no name of its own is not kept once the person leaves it.
 */
export const createWritings = (core: Core) => {
  let all: ReadonlyMap<string, Writing> = new Map()
  const listeners = new Set<() => void>()
  const rests = new Map<string, ReturnType<typeof setTimeout>>()
  const views = countViews()
  const canEnd = (id: string, { isEnding }: Writing) => isEnding && !views.has(id)

  const put = (id: string, writing?: Writing) => {
    const next = new Map(all)
    if (writing) {
      next.set(id, writing)
    } else {
      next.delete(id)
    }
    all = next
    listeners.forEach((listener) => listener())
  }

  const update = (id: string, change: Partial<Writing>) => {
    const writing = all.get(id)
    if (writing) {
      put(id, { ...writing, ...change })
    }
  }

  const rest = (id: string) => {
    clearTimeout(rests.get(id))
    rests.set(
      id,
      setTimeout(() => void save(id), REST)
    )
  }

  const save = async (id: string): Promise<void> => {
    clearTimeout(rests.get(id))
    rests.delete(id)
    const writing = all.get(id)
    if (!writing || writing.isSaving) {
      return
    }
    if (canEnd(id, writing) && isUntouchedScratch(writing.draft)) {
      put(id)
      return core.discard({ ...writing.place, revision: writing.revision })
    }
    if (!isUnsaved(writing)) {
      if (canEnd(id, writing)) {
        put(id)
      } else if (writing.error) {
        update(id, { error: undefined })
      }
      return
    }
    if (isHeld(writing.error)) {
      return update(id, { isEnding: false })
    }
    const { place, draft, saved, revision } = writing
    const details = detailsOf(draft, saved.title)
    update(id, { isSaving: true })
    try {
      const item = await core.save({ ...place, revision, details })
      update(id, {
        isSaving: false,
        error: undefined,
        // What was sent and not what came back, so that a blank the core cuts is no change.
        saved: details,
        revision: item.revision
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
     * Opens an item to write in, or goes on with what was not saved of it. A later revision of one that is open takes
     * its place while nothing is typed that is not saved.
     */
    open: (workspaceId: string, { id, projectId, revision, details }: Item) => {
      const before = all.get(id)
      if (before) {
        const isHeldHere = before.isSaving || before.error || isUnsaved(before) || rests.has(id)
        if (isHeldHere || revision <= before.revision) {
          return update(id, { isEnding: false })
        }
      }
      put(id, {
        place: { workspaceId, projectId, id },
        draft: draftOf(details),
        saved: details,
        revision,
        isSaving: false,
        isEnding: false,
        isChanged: false
      })
    },

    /** Says that a view shows an item, until the function that it returns is called. */
    show: (id: string) =>
      views.show(id, () => {
        if (all.get(id)?.isEnding) {
          void save(id)
        }
      }),

    change: (id: string, draft: Draft) => {
      // Whoever types has not left it.
      update(id, { draft, isChanged: true, isEnding: false })
      rest(id)
    },

    /**
     * Gives an item another name, also one that nobody writes in. It is saved at once, and what cannot be saved stays
     * here as all that is typed. Fails when the item cannot be read.
     */
    async rename(place: ItemOfPlace, title: string) {
      const isOpen = all.has(place.id)
      if (!isOpen) {
        this.open(place.workspaceId, await core.read(place))
      }
      const { draft } = all.get(place.id)!
      update(place.id, {
        draft: { ...draft, title },
        isChanged: true,
        isEnding: !isOpen
      })
      return save(place.id)
    },

    /** Saves at once what is typed anywhere. */
    saveAll: () => [...all.keys()].forEach((id) => void save(id)),

    /** Saves at once what is typed in these items, and says whether all of it is saved then. */
    settle: async (ids: readonly string[]) => {
      for (const id of ids) {
        for (;;) {
          const writing = all.get(id)
          if (!writing || writing.error || !isUnsaved(writing)) {
            break
          }
          // Only one save of an item is under way at a time.
          if (writing.isSaving) {
            await new Promise((next) => setTimeout(next, 20))
          } else {
            await save(id)
          }
        }
      }
      return ids.every((id) => {
        const writing = all.get(id)
        return !writing || !isUnsaved(writing)
      })
    },

    /** Saves what is typed and ends each writing that is saved, once no view shows it. */
    end: (id?: string) => {
      for (const each of id ? [id] : [...all.keys()]) {
        update(each, { isEnding: true })
        void save(each)
      }
    },

    /** The same when the window ends, with whatever it still shows. */
    leave() {
      views.leave()
      this.end()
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
          const { revision, details } = await core.read(writing.place)
          update(id, {
            revision,
            saved: details,
            isSaving: false,
            error: undefined
          })
        } catch (error) {
          return update(id, { isSaving: false, error: error as CommandError })
        }
      }
      return save(id)
    },

    /** Drops what is written in an item that was deleted, or in every item of a deleted project. */
    drop: (deleted: string) => {
      for (const [id, { place }] of all) {
        if (id === deleted || place.projectId === deleted) {
          clearTimeout(rests.get(id))
          put(id)
        }
      }
    }
  }
}

export type Writings = ReturnType<typeof createWritings>
