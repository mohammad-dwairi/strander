import type { ItemKind } from '@ipc/types/item-kind'
import { kindWords } from '@records/item'

/** What a person can create, and what there is a page with all of. */
export type Listed = ItemKind | 'project'

const words: Record<Listed, { readonly one: string; readonly many: string }> = {
  ...kindWords,
  project: { one: 'project', many: 'Projects' }
}

const abouts: Record<Listed, string> = {
  document: 'Anything to read, with tables, charts and diagrams.',
  canvas: 'Cards, shapes and lines on a page without an end.',
  page: 'A page of HTML that an app or a person made.',
  scratch: 'Something to write down now, without a place for it yet.',
  project: 'What belongs to one goal: documents, trackers and code.'
}

/** What they are for, where there is none yet. */
export const listAbout = (what: Listed) => abouts[what]

export const listWords = (what: Listed) => words[what]

/** The id of the page with all of them, in the place of an item's. No item has it, because theirs are UUIDs. */
export const listId = (what: Listed) => `all-${what}`

/** What the page of that id lists, or nothing for the id of an item. */
export const listedAt = (id?: string) => (Object.keys(words) as Listed[]).find((what) => listId(what) === id)
