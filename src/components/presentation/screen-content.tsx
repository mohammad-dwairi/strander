import type { FC } from 'react'

import { MarkdownTree, type screensOf, Source } from '@components/markdown'
import styles from './presentation.module.css'

interface ScreenContentProps {
  /** Nothing until the text is read. */
  readonly screen?: ReturnType<typeof screensOf>[number]
  /** The whole text, when it took too long to read and is shown as it was written. */
  readonly source?: string
}

/** What one part of a presented text says. */
export const ScreenContent: FC<ScreenContentProps> = ({ screen, source }) => {
  const { title, tree } = screen ?? {}
  const hasText = tree !== undefined && tree.children.length > 0
  return (
    <div className={styles.content} data-opening={(title && !hasText) || undefined}>
      {title && <h1 className={`selectable ${styles.title}`}>{title}</h1>}
      {hasText && <MarkdownTree tree={tree} level={2} isLarge />}
      {source !== undefined && <Source text={source} />}
    </div>
  )
}
