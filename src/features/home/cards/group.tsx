import type { FC, ReactNode } from 'react'

import styles from './cards.module.css'

interface GroupProps {
  readonly title: string
  /** The rows, each in an item of a list. */
  readonly children: readonly ReactNode[]
  /** What is said without any. */
  readonly none: string
  /** What is said below them, such as how many more there are. */
  readonly more?: string | false
}

/** Rows of a large part that belong together, under a title. */
export const Group: FC<GroupProps> = ({ title, children, none, more }) => (
  <div>
    <h3 className={styles.heading}>{title}</h3>
    {children.length > 0 ? (
      <ul aria-label={title} className={styles.list}>
        {children}
      </ul>
    ) : (
      <p className={styles.none}>{none}</p>
    )}
    {more && <p className={styles.more}>{more}</p>}
  </div>
)
