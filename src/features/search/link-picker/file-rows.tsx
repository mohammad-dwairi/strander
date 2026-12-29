import { fileAddress, nameOfFile } from '@components/links'
import { codebaseName, FileIcon, nameOf } from '@records/codebase'
import type { useFoundFiles } from '@records/search'
import type { Row } from './row'

/** How many files are listed. More letters find the others. */
const FILES = 50

type FoundFile = NonNullable<ReturnType<typeof useFoundFiles>['data']>[number]

/** The files that were found. Which codebase one is in is worth a word only where there are several. */
export const fileRows = (found: readonly FoundFile[], hasSeveral: boolean) =>
  found.slice(0, FILES).map(({ codebase, path }): Row => {
    const file = `${codebaseName(codebase)}/${path}`
    const way = hasSeveral ? file : path
    return {
      id: `${codebase.id}/${path}`,
      name: nameOf(path),
      words: nameOfFile(file),
      note: way.slice(0, Math.max(0, way.lastIndexOf('/'))),
      icon: <FileIcon name={nameOf(path)} />,
      href: fileAddress(file)
    }
  })
