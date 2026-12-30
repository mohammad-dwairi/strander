import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { NewPinnedNote } from '@ipc/types/new-pinned-note'
import { write } from './cache'

/** Posts a pinned note. The caller keeps the id for another try, so that one intent makes one. */
export const useCreatePinnedNote = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (note: NewPinnedNote) => call('create_pinned_note', note),
    onSuccess: (created, place) =>
      write(cache, place, (notes) => [created, ...notes.filter(({ id }) => id !== created.id)])
  })
}
