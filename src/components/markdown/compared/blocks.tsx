import type { ElementContent } from 'hast'
import { type FC, useMemo } from 'react'

import { MarkdownTree } from '../markdown-tree'
import { type Mark, without } from './marks'

export interface BlocksProps {
  readonly nodes: readonly ElementContent[]
  /** The side that is drawn without the words of the other one. */
  readonly isWithout?: Mark
}

/** Blocks of a compared text, with the marks in them or as one of the two sides had them. */
export const Blocks: FC<BlocksProps> = ({ nodes, isWithout }) => {
  const tree = useMemo(
    () => ({
      type: 'root' as const,
      children: isWithout ? nodes.flatMap((node) => without(node, isWithout)) : [...nodes]
    }),
    [nodes, isWithout]
  )
  return <MarkdownTree tree={tree} level={2} />
}
