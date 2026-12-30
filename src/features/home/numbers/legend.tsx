import type { FC } from 'react'

import styles from './numbers.module.css'

interface LegendProps {
  /** What the two colours of columns stand for, or the two lines of a sprint. */
  readonly names: readonly [string, string]
  readonly isOfLines?: boolean
}

export const Legend: FC<LegendProps> = ({ names: [first, second], isOfLines }) => (
  <span data-lines={isOfLines} className={styles.legend}>
    <span>
      <i data-of={isOfLines ? 'left' : 'person'} /> {first}
    </span>
    <span>
      <i data-of={isOfLines ? 'pace' : 'apps'} /> {second}
    </span>
  </span>
)
