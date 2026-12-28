import type { FC } from 'react'

import styles from './ticket-body.module.css'

interface HeadingProps {
  readonly children: string
  readonly note?: string
}

export const Heading: FC<HeadingProps> = ({ children, note }) => (
  <h2 className={styles.heading}>
    {children}
    {note && <span className={styles.note}>{note}</span>}
  </h2>
)
