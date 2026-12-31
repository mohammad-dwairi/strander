import type { ItemKind } from '@ipc/types/item-kind'
import { kindWords } from '@records/item'

/** What a person can create. */
export type Listed = ItemKind | 'project'

/** What there is a page with all of: one of these, or every item whatever its kind. */
export type AllWhat = Listed | 'item'

const words: Record<AllWhat, { readonly one: string; readonly many: string }> = {
  document: kindWords.document,
  canvas: kindWords.canvas,
  page: kindWords.page,
  tour: kindWords.tour,
  scratch: kindWords.scratch,
  project: { one: 'project', many: 'Projects' },
  item: { one: 'item', many: 'Items' }
}

const abouts: Record<AllWhat, string> = {
  document: 'Anything to read, with tables, charts, and diagrams.',
  canvas: 'Cards, shapes, and lines on a page without an end.',
  page: 'A page of HTML that an app or a person made.',
  tour: 'A walk through code, one step after the other.',
  scratch: 'Something to write down now, without a place for it yet.',
  project: 'What belongs to one goal: documents, trackers, and code.',
  item: 'Documents, canvases, pages of HTML, and tours of code.'
}

/** What they are for, where there is none yet. */
export const listAbout = (what: AllWhat) => abouts[what]

export const listWords = (what: AllWhat) => words[what]

/** The id of the page with all of them, in the place of an item's. No item has it, because theirs are UUIDs. */
export const listId = (what: AllWhat) => `all-${what}`

/** What the page of that id lists, or nothing for the id of an item. */
export const listedAt = (id?: string) => (Object.keys(words) as AllWhat[]).find((what) => listId(what) === id)
