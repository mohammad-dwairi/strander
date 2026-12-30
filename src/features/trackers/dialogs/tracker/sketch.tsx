import type { FC } from 'react'

import styles from '../tracker-dialogs.module.css'

interface SketchProps {
  /** How many cards stand in each column. */
  readonly columns: readonly number[]
}

/** A board of its kind in small. */
export const Sketch: FC<SketchProps> = ({ columns }) => (
  <span aria-hidden className={styles.sketch}>
    {columns.map((cards, column) => (
      <span key={column}>
        {Array.from({ length: cards }, (_, card) => (
          <span key={card} />
        ))}
      </span>
    ))}
  </span>
)
