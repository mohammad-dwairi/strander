import type { FC } from 'react'
import { Button } from 'react-aria-components'

import styles from './activity-panel.module.css'

interface OneDayProps {
  /** The name of the day, as in "Yesterday". */
  readonly name: string
  readonly onShowAll: () => void
}

/** Says that the list is of one day alone, and leads back to all of them. */
export const OneDay: FC<OneDayProps> = ({ name, onShowAll }) => (
  <div className={styles.only}>
    <p role="status">Only {name.replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase())}</p>
    <Button className={styles.action} onPress={onShowAll}>
      Show all
    </Button>
  </div>
)
