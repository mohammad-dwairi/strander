import { useMemo } from 'react'

import { useTree } from '../tree'
import { compareTrees } from './compare'

/** What changed from one text to another: `waiting` until both are read, and `refused` when one is too much to draw. */
export const useComparison = (before: string, after: string) => {
  const [was, is] = [useTree(before), useTree(after)]
  return useMemo(
    () =>
      was === 'refused' || is === 'refused'
        ? 'refused'
        : was === 'waiting' || is === 'waiting'
          ? 'waiting'
          : compareTrees(was, is),
    [was, is]
  )
}
