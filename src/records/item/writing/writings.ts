import type { Item } from '@ipc/types/item'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemDeletion } from '@ipc/types/item-deletion'
import type { ItemDetails } from '@ipc/types/item-details'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { createWritingsOf, type WritingOf } from '@records/saving'
import { detailsOf } from './draft'
import { isUntouchedScratch } from './draft-names'
import type { Draft } from './draft-types'

/** An item that is being written. */
export interface Writing extends WritingOf<Draft, ItemDetails> {
  readonly place: ItemOfPlace
  /** Whether anything was typed since it was opened. */
  readonly isChanged: boolean
}

interface Core {
  readonly read: (place: ItemOfPlace) => Promise<Item>
  readonly save: (change: ItemChange) => Promise<Item>
  /** Deletes a scratch that was left as it was created. A failure leaves it where it is. */
  readonly discard: (scratch: ItemDeletion) => void
}

const textOf = ({ draft, saved }: Writing) => detailsOf(draft, saved.title)

export const isUnsaved = (writing: Writing) => JSON.stringify(textOf(writing)) !== JSON.stringify(writing.saved)

/**
 * What is being written in the items of the window. A scratch with no word in it and no name of its own is not kept once
 * the person leaves it.
 */
export const createWritings = (core: Core) => {
  const writings = createWritingsOf<Draft, ItemDetails, Writing>({
    textOf,
    isUnsaved,
    held: ['item.changed', 'item.not-found'],
    read: async (_, { place }) => {
      const { details, revision } = await core.read(place)
      return { saved: details, revision }
    },
    save: async (_, { place, revision }, details) => (await core.save({ ...place, revision, details })).revision,
    untouched: {
      is: ({ draft }) => isUntouchedScratch(draft),
      discard: ({ place, revision }) => core.discard({ ...place, revision })
    }
  })
  const { subscribe, all, get, update, save, show, type, saveAll, retry } = writings

  /** Opens an item to write in, or goes on with what was not saved of it. */
  const open = (workspaceId: string, { id, projectId, revision, details }: Item) =>
    writings.open(id, {
      place: { workspaceId, projectId, id },
      draft: details,
      saved: details,
      revision,
      isSaving: false,
      isEnding: false,
      isChanged: false
    })

  /** Saves what is typed in an item, or in every one, and ends each writing that is saved once no view shows it. */
  const end = (id?: string) => (id ? [id] : [...all().keys()]).forEach(writings.end)

  /** Saves all that is typed in an item by now, unless that fails. */
  const settleOne = async (id: string) => {
    for (;;) {
      const writing = get(id)
      if (!writing || writing.error || !isUnsaved(writing)) {
        return
      }
      // Only one save of an item is under way at a time.
      if (writing.isSaving) {
        await new Promise((next) => setTimeout(next, 20))
      } else {
        await save(id)
      }
    }
  }

  /**
   * Changes an item, also one that nobody writes in. It is saved at once, and what cannot be saved stays here as all that is
   * typed. Fails when the item cannot be read.
   */
  const changeAt = async (place: ItemOfPlace, next: (draft: Draft) => Draft) => {
    const isOpen = all().has(place.id)
    if (!isOpen) {
      open(place.workspaceId, await core.read(place))
    }
    const { draft } = get(place.id)!
    update(place.id, { draft: next(draft), isChanged: true, isEnding: !isOpen })
    return save(place.id)
  }

  return {
    subscribe,
    all,
    open,
    show,
    saveAll,
    end,
    retry,

    change: (id: string, draft: Draft) => type(id, { draft, isChanged: true }),

    /** Gives an item another name, as `changeAt` does. */
    rename: (place: ItemOfPlace, title: string) => changeAt(place, (draft) => ({ ...draft, title })),

    changeAt,

    /** Saves at once what is typed in these items, and says whether all of it is saved then. */
    settle: async (ids: readonly string[]) => {
      for (const id of ids) {
        await settleOne(id)
      }
      return ids.every((id) => {
        const writing = get(id)
        return !writing || !isUnsaved(writing)
      })
    },

    /** Saves and ends every writing when the window ends, with whatever it still shows. */
    leave: () => {
      writings.leaveViews()
      end()
    },

    /** Drops what is written in an item that was deleted, or in every item of a deleted project. */
    drop: (deleted: string) => writings.drop((id, { place }) => id === deleted || place.projectId === deleted)
  }
}

export type Writings = ReturnType<typeof createWritings>
