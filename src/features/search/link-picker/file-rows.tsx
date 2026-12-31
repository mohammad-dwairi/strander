import { fileAddress, nameOfFile } from '@components/links'
import { codebaseName, FileIcon, nameOf } from '@records/codebase'
import type { useFoundFiles } from '@records/search'
import type { Row } from './row'

/** How many files are listed. More letters find the others. */
const FILES = 50

type FoundFile = NonNullable<ReturnType<typeof useFoundFiles>['data']>[number]

/** The best one of each folder of the Mac first, then the next one of each, so that none of them takes all the room. */
const inTurn = (found: readonly FoundFile[]) => {
  const counts = new Map<string, number>()
  return found
    .map((file) => {
      const turn = counts.get(file.root.id) ?? 0
      counts.set(file.root.id, turn + 1)
      return { ...file, turn }
    })
    .toSorted((one, other) => one.turn - other.turn)
}

/** The files that were found. Which folder of the Mac one is in is worth a word only where there are several. */
export const fileRows = (found: readonly FoundFile[], hasSeveral: boolean) =>
  inTurn(found)
    .slice(0, FILES)
    .map(({ root, path }): Row => {
      const file = `${codebaseName(root)}/${path}`
      const way = hasSeveral ? file : path
      return {
        id: `${root.id}/${path}`,
        name: nameOf(path),
        words: nameOfFile(file),
        note: way.slice(0, Math.max(0, way.lastIndexOf('/'))),
        icon: <FileIcon name={nameOf(path)} />,
        href: fileAddress(file)
      }
    })
