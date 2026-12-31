import type { QueryClient } from '@tanstack/react-query'

import type { OnePlace } from '@ipc/types/one-place'
import type { PinnedNote } from '@ipc/types/pinned-note'
import { noteSaved } from '@records/saving'

export const keyOf = ({ workspaceId, projectId }: OnePlace) => ['pinned-notes', workspaceId, projectId]

/** Changes what is read already after a change was made. A read under way can be older than it. */
export const write = async (
  cache: QueryClient,
  place: OnePlace,
  change: (notes: readonly PinnedNote[]) => PinnedNote[]
) => {
  const queryKey = keyOf(place)
  noteSaved(cache, place.workspaceId)
  await cache.cancelQueries({ queryKey })
  cache.setQueryData<PinnedNote[]>(queryKey, (notes) => (notes ? change(notes) : undefined))
  await cache.invalidateQueries({ queryKey })
}
