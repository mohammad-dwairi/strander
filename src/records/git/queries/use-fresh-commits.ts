import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { commitsKey } from './cache'

/** Reads the commits again each time that a branch or what is checked out moves. */
export const useFreshCommits = (codebaseId: string, ...moved: unknown[]) => {
  const cache = useQueryClient()
  const before = useRef(moved)
  useEffect(() => {
    const was = before.current
    before.current = moved
    if (moved.some((one, at) => was[at] !== undefined && was[at] !== one)) {
      void cache.invalidateQueries({ queryKey: commitsKey(codebaseId) })
    }
  })
}
