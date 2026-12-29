import { useCallback, useState } from 'react'

import { SCRATCHES } from './open-rows'

const FIRST: ReadonlySet<string> = new Set([SCRATCHES])

const keyOf = (placeId: string) => `open-folders-${placeId}`

const read = (placeId: string): ReadonlySet<string> => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(keyOf(placeId)) ?? 'null')
    return Array.isArray(ids) ? new Set(ids.filter((id) => typeof id === 'string')) : FIRST
  } catch {
    return FIRST
  }
}

const keep = (placeId: string, open: ReadonlySet<string>) => {
  try {
    localStorage.setItem(keyOf(placeId), JSON.stringify([...open]))
  } catch {
    // Storage that is refused or full changes only which folders the next launch opens.
  }
}

/** The ids of the folders that are open in the contents of a project, or of a workspace itself, also at the next launch. */
export const useOpenRows = (workspaceId: string, projectId?: string) => {
  // The workspace that an older Strander's projects were put into has the id of one of them.
  const placeId = projectId === workspaceId ? `project-${projectId}` : (projectId ?? workspaceId)
  const [all, setAll] = useState<Record<string, ReadonlySet<string>>>({})
  const open = all[placeId] ?? read(placeId)
  const setOpen = (ids: ReadonlySet<string>) => {
    keep(placeId, ids)
    setAll({ ...all, [placeId]: ids })
  }
  /** Opens folders beside the ones that are open. */
  const reveal = useCallback(
    (ids: readonly string[]) =>
      setAll((all) => {
        const before = all[placeId] ?? read(placeId)
        if (ids.every((id) => before.has(id))) {
          return all
        }
        const open = new Set([...before, ...ids])
        keep(placeId, open)
        return { ...all, [placeId]: open }
      }),
    [placeId]
  )
  return { open, setOpen, reveal }
}
