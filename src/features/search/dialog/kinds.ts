import type { ActionId } from '@components/keymap'

/** What can be looked for, in the order of the tabs. */
export const searchKinds = {
  all: {
    name: 'All',
    action: 'searchAll',
    ask: 'Search everything',
    nothing: (where, sought) => `Nothing in ${where} has “${sought}”`
  },
  items: {
    name: 'Documents',
    ask: 'Words in documents, canvases, and pages',
    nothing: (where, sought) => `No document, canvas, or page in ${where} has “${sought}”`,
    one: 'item'
  },
  tickets: {
    name: 'Trackers',
    ask: 'Words in trackers, or a name such as PAY-12',
    nothing: (where, sought) => `No ticket in ${where} has “${sought}”`,
    one: 'result'
  },
  files: {
    name: 'Files',
    action: 'findFile',
    ask: 'Name of a file',
    nothing: (where, sought) => `No file in ${where} is called “${sought}”`,
    one: 'file'
  },
  lines: {
    name: 'Text in the code',
    action: 'findInCode',
    ask: 'Text in the code',
    nothing: (where, sought) => `No file in ${where} has “${sought}”`,
    one: 'line'
  }
} as const satisfies Record<string, KindWords>

export type SearchKind = keyof typeof searchKinds

interface KindWords {
  readonly name: string
  /** What leads to it by keys. */
  readonly action?: ActionId
  readonly ask: string
  /** Says where nothing has what is looked for. */
  readonly nothing: (where: string, sought: string) => string
  /** The word for one of what is found. */
  readonly one?: string
}

/** What is in the code, which is there only where a codebase is open. */
export const isOfCode = (kind: SearchKind) => kind === 'files' || kind === 'lines'

/** The kinds that there are, all of them or the ones without code. */
export const kindsWith = (hasCode: boolean) =>
  (Object.keys(searchKinds) as SearchKind[]).filter((kind) => hasCode || !isOfCode(kind))
