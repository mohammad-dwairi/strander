import { type FC, type ReactNode, use, useCallback, useMemo, useState } from 'react'

import { type FileLinks, FileLinksContext } from '@components/links'
import { folderOf, pathOf } from './stop'
import type { PullNow } from './use-pull'

export interface PullLinksProps {
  /** Nothing in a tour of the code. */
  readonly pull?: PullNow
  /** Shows a file of the pull request. */
  readonly onOpen: (path: string) => void
  readonly children: ReactNode
}

const NONE: ReadonlySet<string> = new Set()

/** Has the links of a tour lead to the files as the pull request has them, which need not be on this Mac. */
export const PullLinks: FC<PullLinksProps> = ({ pull, onOpen, children }) => {
  const outer = use(FileLinksContext)
  const [asked, setAsked] = useState(NONE)
  const { folder, read } = pull ?? {}
  const outerAsk = outer?.ask
  const ask = useCallback(
    (files: readonly string[]) => {
      const own = files.filter((file) => folderOf(file) === folder)
      setAsked((before) => (own.every((file) => before.has(file)) ? before : new Set([...before, ...own])))
      outerAsk?.(files)
    },
    [folder, outerAsk]
  )
  const links = useMemo(
    (): FileLinks | undefined =>
      outer &&
      (folder === undefined
        ? outer
        : {
            ...outer,
            ask,
            states: new Map([...outer.states, ...[...asked].map((file) => [file, 'there'] as const)]),
            open: (file, lines) => {
              const isChanged = folderOf(file) === folder && read?.files.some(({ path }) => path === pathOf(file))
              return isChanged ? onOpen(pathOf(file)) : outer.open(file, lines)
            }
          }),
    [ask, asked, folder, onOpen, outer, read]
  )
  return <FileLinksContext value={links}>{children}</FileLinksContext>
}
