import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { call } from '@ipc/commands'
import type { AgentsState } from '@ipc/types/agents-state'
import { readRecordsAgain } from '@records/activity'
import { agentsKey } from './cache'

/** How long it takes until the core is asked again, so that what comes at once is drawn at once, in milliseconds. */
const PAUSE = 50

/** The same after a failure. */
const LONG_PAUSE = 5000

const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time))

/**
 * Follows what apps do for as long as the window is open. The core answers once something is not as the page has it, so
 * nothing is asked while nothing happens.
 */
export const useWatchAgents = () => {
  const cache = useQueryClient()
  useEffect(() => {
    let isOver = false
    const watch = async () => {
      let last: AgentsState | undefined
      while (!isOver) {
        try {
          const version = last?.version ?? 0
          const state = await call('watch_agents', { version })
          if (isOver) {
            return
          }
          cache.setQueryData(agentsKey, state)
          if (last && state.changes !== last.changes) {
            void readRecordsAgain(cache)
          }
          last = state
          await pause(PAUSE)
        } catch {
          await pause(LONG_PAUSE)
        }
      }
    }
    void watch()
    return () => {
      isOver = true
    }
  }, [cache])
}
