import { fileOf, linesAt, withLines } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'

const LINK = /strander:\/\/code\/[^\s<>()#]+#L\d+(?:-L?\d+)?/g

/**
 * Whether the lines of a link without a commit were counted in that of the step: those in its own file, and in a pull request
 * those in any other file after the change too, because all of them are read in one commit.
 */
export const isOfStep = (file: string, step: Pick<TourCode, 'file' | 'side'>) =>
  file === step.file || step.side === 'after'

/** The text of a step whose links say the commit of the step where they had none, before it gets another one. */
export const pinnedLinks = (text: string, { commit, ...step }: Pick<TourCode, 'file' | 'commit' | 'side'>) =>
  commit === null
    ? text
    : text.replace(LINK, (href) => {
        const [lines, file] = [linesAt(href), fileOf(href)]
        return lines && !lines.commit && file && isOfStep(file, step) ? withLines(href, { ...lines, commit }) : href
      })
