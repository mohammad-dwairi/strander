import { useMemo, useState } from 'react'

import type { DiffRollback } from '@components/code'
import type { CodeFiles } from '@records/codebase'

/** What puts changes of an open file back, where that can be done, and whether something was put back here. */
export const useRollback = (id: string, files: CodeFiles, canRollBack: boolean) => {
  /** It can be the last change that there was. */
  const [hasRolledBack, setRolledBack] = useState(false)
  const rollback = useMemo<DiffRollback | undefined>(
    () =>
      canRollBack
        ? {
            onRollback: (next, seen) => {
              setRolledBack(true)
              files.rewrite(id, seen, next)
            },
            onUndo: () => files.undo(id),
            onRedo: () => files.redo(id)
          }
        : undefined,
    [canRollBack, files, id]
  )
  return { rollback, hasRolledBack }
}
