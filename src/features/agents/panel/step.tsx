import type { FC, ReactNode } from 'react'

import styles from './panel.module.css'

interface StepProps {
  readonly number: number
  readonly title: string
  readonly children?: ReactNode
}

export const Step: FC<StepProps> = ({ number, title, children }) => (
  <li className={styles.step}>
    <span aria-hidden className={styles.number}>
      {number}
    </span>
    <div className={styles.doing}>
      <h3 className={styles.what}>{title}</h3>
      {children}
    </div>
  </li>
)
