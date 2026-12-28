import { skipToken, useQuery } from '@tanstack/react-query'

import { keyOf } from './cache'

/** When something in the workspace was last saved since the window opened, or nothing when nothing was. */
export const useLastSaved = (workspaceId?: string) =>
  useQuery<string>({
    queryKey: keyOf(workspaceId ?? ''),
    queryFn: skipToken,
    gcTime: Infinity
  }).data
