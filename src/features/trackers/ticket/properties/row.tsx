import type { FC, ReactNode } from 'react'

import styles from './ticket-properties.module.css'

interface RowProps {
  readonly name: string
  readonly children: ReactNode
}

export const Row: FC<RowProps> = ({ name, children }) => (
  <div className={styles.row}>
    <span className={styles.name}>{name}</span>
    {children}
  </div>
)
