import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { PinnedNotesOfPlace } from '@ipc/types/pinned-notes-of-place'
import { keyOf } from './cache'

/** The pinned notes on the home page of a project, or on Home without one, the newest first. */
export const usePinnedNotes = (place: PinnedNotesOfPlace) =>
  useQuery({
    queryKey: keyOf(place),
    queryFn: () => call('list_pinned_notes', place)
  })
