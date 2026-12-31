import { fileOf, linesAt, withLines } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'

const LINK = /strander:\/\/code\/[^\s<>()#]+#L\d+(?:-L?\d+)?/g

/**
 * Whether the lines of a link without a commit were counted in that of the step: those in its own file, and in a pull request
 * those in any other file after the change too, because all of them are read in one commit.
 */
export const isOfStep = (file: string, step: Pick<TourCode, 'file' | 'side'>) =>
  file === step.file || step.side === 'after'

type Counted = Pick<TourCode, 'file' | 'commit' | 'side'>

/** The address of a link that says the commit of the step where it had none, before the step gets another one. */
export const pinnedLink = (href: string, { commit, ...step }: Counted) => {
  const [lines, file] = [linesAt(href), fileOf(href)]
  const isCounted = commit && lines && !lines.commit && file && isOfStep(file, step)
  return isCounted ? withLines(href, { ...lines, commit }) : href
}

/** The text of a step with such links. */
export const pinnedLinks = (text: string, step: Counted) => text.replace(LINK, (href) => pinnedLink(href, step))
