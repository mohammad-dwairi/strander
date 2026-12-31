import type { FC } from 'react'

import styles from './code-card.module.css'

export interface FoldProps {
  readonly count: number
  readonly where: 'above' | 'below'
  readonly onOpen: () => void
}

/** How many lines are left out. A press shows them. */
export const Fold: FC<FoldProps> = ({ count, where, onOpen }) =>
  count > 0 && (
    <button type="button" className={styles.fold} onClick={onOpen}>
      {`${count} ${count === 1 ? 'line' : 'lines'} ${where}`}
    </button>
  )
