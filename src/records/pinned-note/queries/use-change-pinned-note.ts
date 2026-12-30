import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { PinnedNoteChange } from '@ipc/types/pinned-note-change'
import { keyOf, write } from './cache'

/** Changes a pinned note. After a refusal all are read again, so another try is on what is there now. */
export const useChangePinnedNote = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (change: PinnedNoteChange) => call('change_pinned_note', change),
    onSuccess: (changed, place) =>
      write(cache, place, (notes) => notes.map((other) => (other.id === changed.id ? changed : other))),
    onError: (_, place) => cache.invalidateQueries({ queryKey: keyOf(place) })
  })
}
