import type { ChangeKind } from '@ipc/types/change-kind'
import type { GitChange } from '@ipc/types/git-change'
import { foldersTo } from '@records/codebase'

/** What a name is coloured by. To whoever reads the files, one that Git does not know yet is as new as an added one. */
export type ChangeColour = 'added' | 'modified' | 'removed' | 'conflicted'

export const colourOf = (kind: ChangeKind): ChangeColour => (kind === 'untracked' ? 'added' : kind)

/** The word for what was done to a file. The unversioned ones stand together, under a row that says so. */
export const changeWords: Record<ChangeKind, string> = {
  untracked: '',
  added: 'Added',
  modified: 'Modified',
  removed: 'Deleted',
  conflicted: 'Merge conflict'
}

const NONE: ReadonlyMap<string, ChangeColour> = new Map()

/** The colour of each file that was changed, and of the folders that lead to one. */
export const coloursOf = (changes: readonly GitChange[] = []): ReadonlyMap<string, ChangeColour> => {
  if (changes.length === 0) {
    return NONE
  }
  const colours = new Map<string, ChangeColour>()
  for (const { path, kind } of changes) {
    const colour = colourOf(kind)
    colours.set(path, colour)
    for (const folder of foldersTo(path)) {
      // A folder is new only while everything that changed in it is.
      const before = colours.get(folder) ?? colour
      colours.set(folder, before === 'added' && colour === 'added' ? 'added' : 'modified')
    }
  }
  return colours
}

/** The colour of a name in a codebase. What is in an ignored folder is ignored too, unless Git knows it all the same. */
export const namesColour = (
  colours: ReadonlyMap<string, ChangeColour>,
  ignored: ReadonlySet<string>,
  path: string
): ChangeColour | 'ignored' | undefined => {
  const isIgnored = [path, ...foldersTo(path)].some((way) => ignored.has(way))
  return colours.get(path) ?? (isIgnored ? 'ignored' : undefined)
}

/** How many files there are of each colour, without those that there are none of. */
export const countsOf = (changes: readonly GitChange[]) => {
  const counts = new Map<ChangeColour, number>()
  for (const { kind } of changes) {
    const colour = colourOf(kind)
    counts.set(colour, (counts.get(colour) ?? 0) + 1)
  }
  const order = ['conflicted', 'added', 'modified', 'removed'] as const
  return order.flatMap((colour) => {
    const count = counts.get(colour)
    return count ? [{ colour, count }] : []
  })
}

/** What was done to so many files of a colour. */
export const countWords = (colour: ChangeColour, count: number) =>
  colour === 'conflicted'
    ? `merge ${count === 1 ? 'conflict' : 'conflicts'}`
    : colour === 'removed'
      ? 'deleted'
      : colour
