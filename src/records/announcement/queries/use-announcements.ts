import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { AnnouncementsOfPlace } from '@ipc/types/announcements-of-place'
import { keyOf } from './cache'

/** The announcements on the home page of a project, or on Home without one, the newest first. */
export const useAnnouncements = (place: AnnouncementsOfPlace) =>
  useQuery({
    queryKey: keyOf(place),
    queryFn: () => call('list_announcements', place)
  })
