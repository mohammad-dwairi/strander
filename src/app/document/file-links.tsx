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
  /** The codebases and the linked folders of the project, as far as they are known. */
  readonly roots: readonly FileRoot[]
  /** Whether these are all, so that a file that is in none of them is nowhere. */
  readonly areAll: boolean
  readonly onOpen: (file: LinkedPlace, line?: number) => void
  readonly children: ReactNode
}

/** Lets the links of an item to files open these, and say when one is gone. */
export const FileLinks: FC<FileLinksProps> = ({
  place: { workspaceId, projectId },
  roots,
  areAll,
  onOpen,
  children
}) => {
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set())
  const known = useLinkedFiles(workspaceId, projectId, roots, asked)
  const openNow = useRef<Links['open']>(undefined)
  useLayoutEffect(() => {
    openNow.current = (file, lines) => {
      const root = roots.find((_, at) => known[at]?.[file])
      if (root) {
        onOpen({ root, path: file.slice(codebaseName(root).length + 1) }, lines?.from)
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
    const foundIn = new Map<string, string>()
    for (const file of asked) {
      const root = roots.find((_, at) => known[at]?.[file])
      if (root) {
        states.set(file, 'there')
        foundIn.set(file, root.id)
        continue
      }
      // Two folders can have one name, and the file is in one of them.
      const own = known.filter((_, at) => file.startsWith(`${codebaseName(roots[at])}/`))
      if (areAll && own.every((files) => files?.[file] === false)) {
        states.set(file, own.length === 0 ? 'unlinked' : 'gone')
      }
    }
    return {
      states,
      foundIn,
      ask,
      open: (file, lines) => openNow.current?.(file, lines)
    }
  }, [areAll, asked, ask, known, roots])
  return <FileLinksContext value={links}>{children}</FileLinksContext>
}
