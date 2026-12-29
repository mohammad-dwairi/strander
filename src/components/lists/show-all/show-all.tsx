import type { FC } from 'react'
import { Button } from 'react-aria-components'

import styles from './show-all.module.css'

export interface ShowAllProps {
  readonly count: number
  /** What there is more of, such as "documents". */
  readonly of: string
  readonly onPress: () => void
}

/** Leads from the few of a list that are shown to all of it. */
export const ShowAll: FC<ShowAllProps> = ({ count, of, onPress }) => (
  <Button aria-label={`Show all ${count} ${of}`} className={styles.all} onPress={onPress}>
    Show all {count}
  </Button>
)
