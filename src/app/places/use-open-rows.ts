import { useCallback, useMemo, useState } from 'react'

import { keepIds, keptIds } from './kept-ids'
import { SCRATCHES } from './open-rows'

const FIRST: ReadonlySet<string> = new Set([SCRATCHES])

const keyOf = (placeId: string) => `open-folders-${placeId}`

const read = (placeId: string): ReadonlySet<string> => {
  const ids = keptIds(keyOf(placeId))
  return ids ? new Set(ids) : FIRST
}

const keep = (placeId: string, open: ReadonlySet<string>) => keepIds(keyOf(placeId), [...open])

/** The ids of the folders that are open in the contents of a project, or of a workspace itself, also at the next launch. */
export const useOpenRows = (workspaceId: string, projectId?: string) => {
  const placeId = projectId ?? workspaceId
  const [all, setAll] = useState<Record<string, ReadonlySet<string>>>({})
  const first = useMemo(() => read(placeId), [placeId])
  const open = all[placeId] ?? first
  const setOpen = (ids: ReadonlySet<string>) => {
    keep(placeId, ids)
    setAll({ ...all, [placeId]: ids })
  }
  /** Opens folders beside the ones that are open. */
  const reveal = useCallback(
    (ids: readonly string[]) =>
      setAll((all) => {
        const before = all[placeId] ?? first
        if (ids.every((id) => before.has(id))) {
          return all
        }
        const open = new Set([...before, ...ids])
        keep(placeId, open)
        return { ...all, [placeId]: open }
      }),
    [placeId, first]
  )
  return { open, setOpen, reveal }
}
