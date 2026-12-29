import { useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { AgentsState } from '@ipc/types/agents-state'
import { readRecordsAgain } from '@records/activity'
import { useWatch } from '@records/watch'
import { agentsKey } from './cache'

/** Follows what apps do for as long as the window is open. */
export const useWatchAgents = () => {
  const cache = useQueryClient()
  useWatch<AgentsState>(
    (version) => call('watch_agents', { version }),
    (state, last) => {
      cache.setQueryData(agentsKey, state)
      if (last && state.changes !== last.changes) {
        void readRecordsAgain(cache)
      }
    }
  )
}
