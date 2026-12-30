import type { FC } from 'react'

import type { MarkdownProps } from './markdown'
import { MarkdownTree } from './markdown-tree'
import { Source } from './source'
import { useTree } from './tree'

export const Drawn: FC<MarkdownProps> = ({ text, level, from }) => {
  const tree = useTree(text, from)
  if (tree === 'refused') {
    return <Source text={text} />
  }
  return <MarkdownTree tree={tree === 'waiting' ? undefined : tree} level={level} />
}
