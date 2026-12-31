import type { FC, ReactNode } from 'react'

import { MarkdownTree, Source, useTree } from '@components/markdown'
import type { TourStep } from '@ipc/types/tour-step'
import styles from './slides.module.css'

export interface SlideProps {
  readonly step: TourStep
  /** The code beside the text. Without it, the text has all of the width. */
  readonly children?: ReactNode
}

/** One step of a tour: what it says, large enough to be read first, and the code that it is about. */
export const Slide: FC<SlideProps> = ({ step: { title, text }, children }) => {
  const tree = useTree(text)
  return (
    <div className={children ? styles.pair : styles.alone}>
      <div data-column="" tabIndex={-1} className={styles.text}>
        <div className={styles.words}>
          <h2 className={`selectable ${styles.title}`}>{title}</h2>
          {tree === 'refused' ? (
            <Source text={text} />
          ) : (
            text && <MarkdownTree tree={tree === 'waiting' ? undefined : tree} level={3} isLarge />
          )}
        </div>
      </div>
      {children && <div className={styles.beside}>{children}</div>}
    </div>
  )
}
