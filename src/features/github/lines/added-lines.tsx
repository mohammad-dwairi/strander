import type { FC } from 'react'

import styles from './added-lines.module.css'

interface AddedLinesProps {
  readonly additions: number
  readonly deletions: number
  /** Whether they have no colours, beside a name that has one. */
  readonly isPlain?: boolean
}

/** How many lines were added and removed. What is none is left out. */
export const AddedLines: FC<AddedLinesProps> = ({ additions, deletions, isPlain }) => (
  <span className={styles.lines} data-plain={isPlain}>
    {additions > 0 && <span data-change="added">+{additions.toLocaleString('en')}</span>}
    {deletions > 0 && <span data-change="removed">−{deletions.toLocaleString('en')}</span>}
  </span>
)
