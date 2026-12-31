import type { FC, ReactNode } from 'react'
import { Button, type PressEvent } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from './cards.module.css'

interface RowProps {
  readonly icon: ReactNode
  readonly name: string
  /** Where it is, or why it is there. */
  readonly place?: string
  /** Whether that says that something waits for the person, or is late. */
  readonly tone?: 'waiting' | 'late'
  /** What stands before the name and belongs to it: how a ticket is called. */
  readonly lead?: string
  /** Whether that stands below the name and not at the end of the row. */
  readonly isStacked?: boolean
  /** Whether it is a place that is entered. It stands as a button of its own then, with an arrow at its end. */
  readonly isWay?: boolean
  readonly onPress: (event: PressEvent) => void
}

/** A line of a list on the page, which leads to what it names. */
export const Row: FC<RowProps> = ({ icon, name, place, tone, lead, isStacked, isWay, onPress }) => (
  <Button className={styles.row} data-stacked={isStacked || undefined} data-way={isWay || undefined} onPress={onPress}>
    {icon}
    <span className={styles.words}>
      <span className={styles.name}>
        {lead && <span className={styles.key}>{lead}</span>} {name}
      </span>
      {place && (
        <span data-tone={tone} className={styles.place}>
          {place}
        </span>
      )}
    </span>
    {isWay && <Icon name="chevron-right" />}
  </Button>
)
