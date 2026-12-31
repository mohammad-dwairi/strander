import type { ItemKind } from '@ipc/types/item-kind'

/** What a project has. A workspace itself has scratches too, and no tours. */
export const projectKinds: readonly ItemKind[] = ['document', 'canvas', 'page', 'tour']

/** What a person creates in Strander. A tour is written by an AI app. */
export type CreatedKind = Exclude<ItemKind, 'tour'>

export const createdKinds: readonly CreatedKind[] = ['document', 'canvas', 'page']

export const kindWords: Record<ItemKind, { readonly one: string; readonly many: string }> = {
  document: { one: 'document', many: 'Documents' },
  canvas: { one: 'canvas', many: 'Canvases' },
  page: { one: 'page', many: 'Pages' },
  tour: { one: 'tour', many: 'Tours' },
  scratch: { one: 'scratch', many: 'Scratches' }
}

/** What creates one is called "New" and this. A page is written elsewhere, so it comes from a file. */
export const newWords = (kind: CreatedKind) => (kind === 'page' ? 'page from HTML file…' : kindWords[kind].one)

/** What the text of an item is called, where it stands beside its name. */
export const textWord = 'Text'
