import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './dot.module.css'

export interface DotProps {
  /** The number of the step, and 0 for the full picture. */
  readonly step: number
  readonly state?: 'was' | 'now'
  /** Whether the code of the step is not what it was written about. */
  readonly isNoted?: boolean
}

/** The place of a step on the strand of a tour. */
export const Dot: FC<DotProps> = ({ step, state, isNoted }) => (
  <span aria-hidden data-dot={state ?? ''} data-noted={isNoted || undefined} className={styles.dot}>
    {step === 0 ? <Icon name="tour" /> : step}
  </span>
)
