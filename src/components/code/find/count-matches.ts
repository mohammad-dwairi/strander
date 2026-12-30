import type { SearchQuery } from '@codemirror/search'
import type { EditorState } from '@codemirror/state'

/** More than these are not counted, so that typing stays quick in a long file. */
export const MOST = 1000

export interface Matches {
  readonly count: number
  /** Which of them is selected, from 1, or 0 when none is. */
  readonly at: number
}

/** How often what is looked for is there, and at which one of them the person is. */
export const countMatches = (query: SearchQuery, state: EditorState): Matches => {
  if (!query.valid) {
    return { count: 0, at: 0 }
  }
  const { from, to } = state.selection.main
  const matches = query.getCursor(state)
  let count = 0
  let at = 0
  for (let next = matches.next(); !next.done && count <= MOST; next = matches.next()) {
    count++
    if (next.value.from === from && next.value.to === to) {
      at = count
    }
  }
  return { count, at }
}

export const matchWords = ({ count, at }: Matches) => {
  if (count === 0) {
    return 'Nothing found'
  }
  const all = count > MOST ? `${MOST}+` : `${count}`
  if (at > 0 && at <= MOST) {
    return `${at} of ${all}`
  }
  return count === 1 ? '1 match' : `${all} matches`
}
