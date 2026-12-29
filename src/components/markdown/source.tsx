import type { FC } from 'react'

import styles from './markdown.module.css'

interface SourceProps {
  readonly text: string
}

/** A text as it was written, in the place of one that cannot be drawn. */
export const Source: FC<SourceProps> = ({ text }) => (
  <div className={styles.text}>
    <p className={styles.address}>Strander could not lay this text out, so it is shown as it was written.</p>
    <pre>{text}</pre>
  </div>
)
