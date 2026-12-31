import type { LineRange } from '@components/code'
import type { ReviewSpot } from '@ipc/types/review-spot'
import type { ChangeOfStop } from './stop'
import type { PullNow } from './use-pull'

/**
 * Where a comment on some lines can stand: on those of them that are in the first part of the file that GitHub takes one in, and
 * nowhere once the pull request is closed.
 */
export const spotOf = (
  { file, side }: ChangeOfStop,
  { head, isOpen }: Pick<NonNullable<PullNow['read']>, 'head' | 'isOpen'>,
  { from, to }: LineRange
): ReviewSpot | undefined => {
  if (!file || !isOpen) {
    return undefined
  }
  const parts = file.hunks.map((hunk) => {
    const [start, count] = side === 'before' ? [hunk.before, hunk.beforeCount] : [hunk.after, hunk.afterCount]
    return { from: Math.max(from, start), to: Math.min(to, start + count - 1) }
  })
  const lines = parts.find(({ from, to }) => from <= to)
  return lines && { commit: head, path: file.path, side, ...lines }
}
