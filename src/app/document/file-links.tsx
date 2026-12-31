import { type FC, type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { type FileLinks as Links, FileLinksContext, type FileState } from '@components/links'
import type { OnePlace } from '@ipc/types/one-place'
import { codebaseName, type FileRoot, useLinkedFiles } from '@records/codebase'

/** A file that a text leads to, and the folder of the Mac that it is in. */
export interface LinkedPlace {
  readonly root: FileRoot
  readonly path: string
}

export interface FileLinksProps {
  readonly place: OnePlace
  /** The codebases and the linked folders of the project, once they are known. */
  readonly roots?: readonly FileRoot[]
  readonly onOpen: (file: LinkedPlace, line?: number) => void
  readonly children: ReactNode
}

/** Lets the links of an item to files open these, and say when one is gone. */
export const FileLinks: FC<FileLinksProps> = ({ place: { workspaceId, projectId }, roots, onOpen, children }) => {
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set())
  const known = useLinkedFiles(workspaceId, projectId, roots, asked)
  const openNow = useRef<Links['open']>(undefined)
  useLayoutEffect(() => {
    openNow.current = (file, line) => {
      const at = known.findIndex((files) => files?.[file])
      const root = roots?.[at]
      if (root) {
        onOpen({ root, path: file.slice(codebaseName(root).length + 1) }, line)
      }
    }
  })
  const ask = useCallback(
    (files: readonly string[]) =>
      setAsked((before) => (files.every((file) => before.has(file)) ? before : new Set([...before, ...files]))),
    []
  )
  const links = useMemo<Links>(() => {
    const states = new Map<string, FileState>()
    // Outside a project no folder is linked.
    const linked = projectId ? roots : []
    if (linked) {
      for (const file of asked) {
        // Two folders can have one name, and the file is in one of them.
        const own = known.filter((_, at) => file.startsWith(`${codebaseName(linked[at])}/`))
        if (own.length === 0) {
          states.set(file, 'unlinked')
        } else if (own.some((files) => files?.[file])) {
          states.set(file, 'there')
        } else if (own.every((files) => files?.[file] === false)) {
          states.set(file, 'gone')
        }
      }
    }
    return {
      states,
      ask,
      open: (file, line) => openNow.current?.(file, line)
    }
  }, [asked, ask, known, projectId, roots])
  return <FileLinksContext value={links}>{children}</FileLinksContext>
}
