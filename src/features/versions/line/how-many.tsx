import type { FC } from 'react'

import { useComparison } from '@components/markdown'
import { count } from '@records/words'

export interface HowManyProps {
  readonly before: string
  readonly after: string
}

/** How many changes lead from one text to another, once they are compared. */
export const HowMany: FC<HowManyProps> = ({ before, after }) => {
  const comparison = useComparison(before, after)
  return typeof comparison === 'string' ? null : <>, {count(comparison.changes, 'change')}</>
}
