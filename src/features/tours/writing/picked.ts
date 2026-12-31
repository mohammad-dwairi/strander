import type { LineRange, ShownLine } from '@components/code'
import { type Aimed, fileAddress, withLines } from '@components/links'
import type { DiffSide } from '@ipc/types/diff-side'
import type { TourCode } from '@ipc/types/tour-code'
import type { TourLines } from '@ipc/types/tour-lines'
import { isOfStep, pinnedLink } from '../pinned-links'

/**
 * What lines are called that were picked out of those that are shown. In a pull request they are on a side: on that before
 * the change only when all of them were taken out, unless the side is given. Nothing when none of them is on that.
 */
export const pickedLines = (
  shown: readonly ShownLine[],
  { from, to }: LineRange,
  isOfPull: boolean,
  given?: DiffSide
): { readonly lines: TourLines; readonly side: DiffSide | null } | undefined => {
  const chosen = shown.slice(from - 1, to)
  const side = given ?? (chosen.some(({ number }) => number !== undefined) ? 'after' : 'before')
  const numbers = chosen.flatMap(({ number, was }) => (side === 'before' ? was : number) ?? [])
  return numbers.length > 0
    ? { lines: { from: numbers[0], to: numbers.at(-1)! }, side: isOfPull ? side : null }
    : undefined
}

/**
 * The address of lines that some words of a step are about. It names no commit where that of the step says it already. Lines
 * that nobody committed can be counted in none, and then neither can the step be: `isLoose` says that it has to let go of its.
 */
export const aimedAt = (
  { file, lines, commit }: TourCode,
  own: TourCode | null
): Aimed & { readonly isLoose: boolean } => {
  const known = own && isOfStep(file, own) ? own.commit : null
  const address = fileAddress(file)
  const href = lines
    ? withLines(address, { ...lines, commit: commit === known ? undefined : (commit ?? undefined) })
    : address
  const isLoose = known !== null && commit === null
  return { href, isLoose, pinned: isLoose ? (href) => pinnedLink(href, own!) : undefined }
}
