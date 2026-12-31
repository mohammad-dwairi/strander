import { count } from '@records/words'
import type { Result } from '../results'
import { type SearchKind, searchKinds } from './kinds'

/** How many of each kind are among all of them. */
const FEW = 5

/** What was found of one kind. */
export interface Group {
  readonly kind: Exclude<SearchKind, 'all'> | 'projects' | 'workspaces'
  readonly name: string
  readonly results: readonly Result[]
  /** Whether there are more than these. */
  readonly isCut: boolean
  /** Whether these are of what is typed by now. */
  readonly isSettled: boolean
}

/** A row that opens what was found, or the one that leads to all of its kind. */
export type Row = Result | { readonly id: string; readonly all: SearchKind }

/** What a person goes to by its name. It has no page with all that was found. */
const isPlace = (kind: Group['kind']) => kind === 'projects' || kind === 'workspaces'

/** The first ones of a group, with a row that leads to all of them when there are more. */
export const fewOf = ({ kind, results, isCut }: Group): readonly Row[] => {
  const few = results.slice(0, FEW)
  return isPlace(kind) || (few.length === results.length && !isCut) ? few : [...few, { id: `all-${kind}`, all: kind }]
}

/** What the row that leads to all of a group says. */
export const allWords = ({ results, isCut }: Group) => (isCut ? 'Show more' : `Show all ${results.length}`)

/** How many there are, in words. */
export const countWords = ({ kind, results: { length }, isCut }: Group) => {
  if (length === 0 || isPlace(kind)) {
    return ''
  }
  const { one } = searchKinds[kind]
  return isCut ? `The first ${length} ${one}s` : count(length, one)
}
