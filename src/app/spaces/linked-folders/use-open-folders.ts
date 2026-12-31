import { useState } from 'react'

import type { LinkedFolder } from '@ipc/types/linked-folder'

/**
 * The ways of the folders that are open in the tree. The linked ones are open until the person closes them, also one that
 * is linked later. The next launch begins anew.
 */
export const useOpenFolders = (linked: readonly LinkedFolder[]) => {
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const roots = linked.map(({ id }) => id)
  const open: ReadonlySet<string> = new Set([...roots.filter((id) => !closed.has(id)), ...opened])
  return {
    open,
    change: (change: (open: ReadonlySet<string>) => ReadonlySet<string>) => {
      const next = change(open)
      setOpened(next)
      setClosed(new Set(roots.filter((id) => !next.has(id))))
    }
  }
}
