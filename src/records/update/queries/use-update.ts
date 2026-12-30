import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { updateKey } from './cache'

/** How long until it is asked again how much is here, in milliseconds. GitHub is asked nothing meanwhile. */
const SOON = 300

/** Whether there is a newer Strander, which is looked up when the person asks for it and never by itself. */
export const useUpdate = () =>
  useQuery({
    queryKey: updateKey,
    queryFn: () => call('check_update', {}),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchInterval: ({ state }) => state.data?.stage.is === 'downloading' && SOON
  })
