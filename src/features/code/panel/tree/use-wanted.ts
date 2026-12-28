import { useEffect, useEffectEvent, useRef } from 'react'

import { foldersTo } from '@records/codebase'
import type { Shown } from './use-selected'

export interface Wanted {
  /** The file to bring into sight, or nothing once it is. */
  readonly path: () => string | undefined
  readonly forget: () => void
}

/** The file that is to come into sight once its folders are read, which this opens. */
export const useWanted = (
  { openPath, asked, newEntry }: Shown,
  onOpenFolders: (change: (open: ReadonlySet<string>) => ReadonlySet<string>) => void
): Wanted => {
  const wanted = useRef<string>(undefined)
  const showOpen = useEffectEvent(() => {
    if (openPath === undefined) {
      return
    }
    wanted.current = openPath
    const way = foldersTo(openPath)
    onOpenFolders((open) => (way.every((folder) => open.has(folder)) ? open : new Set([...open, ...way])))
  })
  useEffect(() => {
    if (newEntry) {
      wanted.current = newEntry.path
    }
  }, [newEntry])
  // The file on screen is always in sight here once it is opened. The person can fold its folder after that.
  useEffect(() => showOpen(), [openPath, asked])
  return {
    path: () => wanted.current,
    forget: () => {
      wanted.current = undefined
    }
  }
}
