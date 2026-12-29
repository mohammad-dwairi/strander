import type { FC, ReactNode } from 'react'

import styles from './ticket-properties.module.css'

interface MarkProps {
  readonly children: ReactNode
}

/** Whatever its mark is, each value starts at one edge. */
export const Mark: FC<MarkProps> = ({ children }) => <span className={styles.mark}>{children}</span>
