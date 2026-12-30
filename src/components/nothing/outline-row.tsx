import type { FC } from 'react'

import styles from './nothing.module.css'
import { OutlineBar } from './outline-bar'

export interface OutlineRowProps {
  /** How long its name is, such as "60%". */
  readonly width: string
  /** Whether it is in the row above it, as a file is in a folder. */
  readonly isInside?: boolean
}

/** A row of an outline: a mark, and a bar for its name. */
export const OutlineRow: FC<OutlineRowProps> = ({ width, isInside }) => (
  <span className={styles.row} data-inside={isInside}>
    <OutlineBar width="12px" height={12} />
    <OutlineBar width={width} />
  </span>
)
