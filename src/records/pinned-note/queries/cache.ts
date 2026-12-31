import type { QueryClient } from '@tanstack/react-query'

import type { OnePlace } from '@ipc/types/one-place'
import type { PinnedNote } from '@ipc/types/pinned-note'
import { changeAndReadAgain, noteSaved } from '@records/saving'

export const keyOf = ({ workspaceId, projectId }: OnePlace) => ['pinned-notes', workspaceId, projectId]

/** Changes what is read already after a change was made. */
export const write = async (
  cache: QueryClient,
  place: OnePlace,
  change: (notes: readonly PinnedNote[]) => PinnedNote[]
) => {
  noteSaved(cache, place.workspaceId)
  await changeAndReadAgain<PinnedNote[]>(cache, keyOf(place), (notes) => notes && change(notes))
}
