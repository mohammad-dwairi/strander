import type { FC, ReactNode } from 'react'

import styles from './nothing.module.css'

/** A dashed frame with an outline of what will be here, for a place that has other words beside it than a title. */
export const Outline: FC<{ readonly children: ReactNode }> = ({ children }) => (
  <div aria-hidden className={styles.outline}>
    {children}
  </div>
)
