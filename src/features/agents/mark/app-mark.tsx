import type { FC } from 'react'

import { initialsOf } from '@components/face'
import styles from './mark.module.css'

interface AppMarkProps {
  readonly app: string
}

/** An app as a round mark with its letters, beside its name. */
export const AppMark: FC<AppMarkProps> = ({ app }) => (
  <span aria-hidden className={styles.mark}>
    {initialsOf(app)}
  </span>
)
