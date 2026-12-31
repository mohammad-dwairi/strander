import { useState } from 'react'

import type { LinkedFolder } from '@ipc/types/linked-folder'

interface State {
  readonly opened: ReadonlySet<string>
  readonly closed: ReadonlySet<string>
}

/**
 * The ways of the folders that are open in the tree. The linked ones are open until the person closes them, also one that
 * is linked later. The next launch begins anew.
 */
export const useOpenFolders = (linked: readonly LinkedFolder[]) => {
  const [state, setState] = useState<State>({ opened: new Set(), closed: new Set() })
  const roots = linked.map(({ id }) => id)
  const openIn = ({ opened, closed }: State): ReadonlySet<string> =>
    new Set([...roots.filter((id) => !closed.has(id)), ...opened])
  return {
    open: openIn(state),
    change: (change: (open: ReadonlySet<string>) => ReadonlySet<string>) =>
      setState((state) => {
        const opened = change(openIn(state))
        // The linked folders of other projects stay as they are.
        const others = [...state.closed].filter((id) => !roots.includes(id))
        return { opened, closed: new Set([...others, ...roots.filter((id) => !opened.has(id))]) }
      })
  }
}
