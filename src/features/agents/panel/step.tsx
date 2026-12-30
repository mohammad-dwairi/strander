import type { FC, ReactNode } from 'react'

import { Icon } from '@components/controls'
import styles from './panel.module.css'

interface StepProps {
  readonly number: number
  /** Whether nothing is left to do of it. */
  readonly isDone?: boolean
  readonly title: string
  readonly children?: ReactNode
}

export const Step: FC<StepProps> = ({ number, isDone = false, title, children }) => (
  <li data-done={isDone || undefined} className={styles.step}>
    <span aria-hidden className={styles.number}>
      {isDone ? <Icon name="check" /> : number}
    </span>
    <div className={styles.doing}>
      <h3 className={styles.what}>{title}</h3>
      {children}
    </div>
  </li>
)
