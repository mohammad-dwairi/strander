import { type FC, useMemo } from 'react'

import { MarkdownTree, pictureIn, Source, useTree } from '@components/markdown'
import type { Tour } from '@ipc/types/tour'
import type { OpenPull } from './open-pull'
import { PullSize } from './pull-size'
import { sizeWords } from './size-words'
import styles from './slides.module.css'
import type { PullNow } from './use-pull'

export interface OpeningProps {
  readonly title: string
  readonly tour: Tour
  /** The pull request that it leads through, if it is about one. */
  readonly pull?: PullNow
  readonly onOpenPull: OpenPull
  readonly onGo: (step: number) => void
}

/** What a tour is about, beside the drawing of it, or beside what its steps are called where it has none. */
export const Opening: FC<OpeningProps> = ({ title, tour, pull, onOpenPull, onGo }) => {
  const tree = useTree(tour.text)
  const parts = useMemo(() => (typeof tree === 'string' ? undefined : pictureIn(tree)), [tree])
  return (
    <div className={styles.opening}>
      <div data-column="" tabIndex={-1} className={styles.text}>
        <div className={styles.words}>
          <h1 className={`selectable ${styles.name}`}>{title}</h1>
          {tree === 'refused' ? (
            <Source text={tour.text} />
          ) : (
            tour.text && <MarkdownTree tree={parts?.words} level={2} isLarge />
          )}
          <p className={styles.size}>{sizeWords(tour)}</p>
          {pull && <PullSize tour={tour} pull={pull} onOpenPull={onOpenPull} />}
        </div>
      </div>
      <div className={styles.beside}>
        {parts?.picture ? (
          <MarkdownTree tree={parts.picture} level={2} isLarge />
        ) : (
          tree !== 'waiting' && (
            <ol aria-label="All steps" className={styles.contents}>
              {tour.steps.map(({ title }, at) => (
                <li key={at}>
                  <button type="button" onClick={() => onGo(at + 1)}>
                    <span aria-hidden>{at + 1}</span>
                    {title}
                  </button>
                </li>
              ))}
            </ol>
          )
        )}
      </div>
    </div>
  )
}
