import type { QueryClient } from '@tanstack/react-query'

import type { PinnedNote } from '@ipc/types/pinned-note'
import type { PinnedNotesOfPlace } from '@ipc/types/pinned-notes-of-place'
import { noteSaved } from '@records/saving'

export const keyOf = ({ workspaceId, projectId }: PinnedNotesOfPlace) => ['pinned-notes', workspaceId, projectId]

/** Changes what is read already after a change was made. A read under way can be older than it. */
export const write = async (
  cache: QueryClient,
  place: PinnedNotesOfPlace,
  change: (notes: readonly PinnedNote[]) => PinnedNote[]
) => {
  const queryKey = keyOf(place)
  noteSaved(cache, place.workspaceId)
  await cache.cancelQueries({ queryKey })
  cache.setQueryData<PinnedNote[]>(queryKey, (notes) => (notes ? change(notes) : undefined))
  await cache.invalidateQueries({ queryKey })
}
