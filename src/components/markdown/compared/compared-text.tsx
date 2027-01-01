import { type FC, useMemo } from 'react'

import { Blocks } from './blocks'
import type { Comparison } from './compare'

/** A text with what was changed in it, word by word: what was added has a line below it, and what was removed one through it. */
export const ComparedText: FC<{ readonly comparison: Comparison }> = ({ comparison }) => {
  const nodes = useMemo(() => comparison.blocks.flatMap(({ nodes }) => nodes), [comparison])
  return <Blocks nodes={nodes} />
}
