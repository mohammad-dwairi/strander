import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import styles from './cards.module.css'

interface RowProps {
  readonly icon: ReactNode
  readonly name: string
  /** Where it is, or why it is there. */
  readonly place?: string
  /** Whether that stands below the name and not at the end of the row. */
  readonly isStacked?: boolean
  readonly onPress: () => void
}

/** A line of a list on the page, which leads to what it names. */
export const Row: FC<RowProps> = ({ icon, name, place, isStacked, onPress }) => (
  <Button className={styles.row} data-stacked={isStacked || undefined} onPress={onPress}>
    {icon}
    <span className={styles.words}>
      <span className={styles.name}>{name}</span>
      {place && <span className={styles.place}>{place}</span>}
    </span>
  </Button>
)
