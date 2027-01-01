import type { DocumentComment } from '@ipc/types/document-comment'
import { cut, type Hunk, hunksOf, type Lines, linesOf } from './hunks'

/** One change of a version, and the comment that it was made for, as far as an app named one. */
export interface ChangeOfVersion {
  readonly hunk: Hunk
  /** The Markdown that was there, and what is there instead. */
  readonly was: string
  readonly is: string
  readonly commentId?: string
}

/** Whether `words` are somewhere in the text so that they reach into these lines. */
const isIn = (lines: readonly string[], place: Lines, words: string) => {
  if (!words || place.from === place.to) {
    return false
  }
  const text = lines.join('\n')
  const start = lines.slice(0, place.from).reduce((sum, line) => sum + line.length + 1, 0)
  const end = start + cut(lines, place).length
  for (let at = text.indexOf(words); at >= 0 && at < end; at = text.indexOf(words, at + 1)) {
    if (at + words.length > start) {
      return true
    }
  }
  return false
}

/** What changed in the version `number` since the one before, and what of it a comment asked for. */
export const changesOfVersion = (
  { number, was, is }: { readonly number: number; readonly was: string; readonly is: string },
  comments: readonly DocumentComment[]
): ChangeOfVersion[] => {
  const [wasLines, isLines] = [linesOf(was), linesOf(is)]
  const named = comments.flatMap(({ id, answers }) =>
    answers.flatMap(({ change }) => (change?.version === number ? { id, change } : []))
  )
  return hunksOf(wasLines, isLines).map((hunk) => ({
    hunk,
    was: cut(wasLines, hunk.was),
    is: cut(isLines, hunk.is),
    commentId: named.find(({ change }) => isIn(isLines, hunk.is, change.is) || isIn(wasLines, hunk.was, change.was))?.id
  }))
}
