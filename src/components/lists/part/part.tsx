import type { FC, ReactNode } from 'react'

import styles from './part.module.css'

export interface PartProps {
  readonly title: string
  /** What can be done with it, at the right of its title. */
  readonly actions?: ReactNode
  readonly children: ReactNode
}

/** A part of a home page, under its title. */
export const Part: FC<PartProps> = ({ title, actions, children }) => (
  <section className={styles.part}>
    <header className={styles.header}>
      <h2 className={styles.title}>{title}</h2>
      {actions}
    </header>
    {children}
  </section>
)
