import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { PinnedNoteDeletion } from '@ipc/types/pinned-note-deletion'
import { keyOf, write } from './cache'

/** Deletes a pinned note for good. */
export const useDeletePinnedNote = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (deletion: PinnedNoteDeletion) => call('delete_pinned_note', deletion),
    onSuccess: (_, { id, ...place }) => write(cache, place, (notes) => notes.filter((other) => other.id !== id)),
    onError: (_, place) => cache.invalidateQueries({ queryKey: keyOf(place) })
  })
}
