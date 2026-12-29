import type { ItemKind } from '@ipc/types/item-kind'

/** What a project has. A workspace itself has scratches too. */
export const projectKinds: readonly ItemKind[] = ['document', 'canvas', 'page']

export const kindWords: Record<ItemKind, { readonly one: string; readonly many: string }> = {
  document: { one: 'document', many: 'Documents' },
  canvas: { one: 'canvas', many: 'Canvases' },
  page: { one: 'page', many: 'Pages' },
  scratch: { one: 'scratch', many: 'Scratches' }
}

/** What creates one is called "New" and this. A page is written elsewhere, so it comes from a file. */
export const newWords = (kind: ItemKind) => (kind === 'page' ? 'page from HTML file…' : kindWords[kind].one)

/** What the text of an item is called, where it stands beside its name. */
export const textWord = 'Text'
