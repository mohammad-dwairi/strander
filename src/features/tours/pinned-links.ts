import { fileOf, linesAt, withLines } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'

const LINK = /strander:\/\/code\/[^\s<>()#]+#L\d+(?:-L?\d+)?/g

/**
 * The text of a step whose links into its own file say the commit that their lines were counted in. Without that they were
 * counted in the one of the step, so this comes before the step gets another one.
 */
export const pinnedLinks = (text: string, { file, commit }: Pick<TourCode, 'file' | 'commit'>) =>
  commit === null
    ? text
    : text.replace(LINK, (href) => {
        const lines = linesAt(href)
        return lines && !lines.commit && fileOf(href) === file ? withLines(href, { ...lines, commit }) : href
      })
