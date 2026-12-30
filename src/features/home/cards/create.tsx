import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from './cards.module.css'

interface CreateProps {
  /** Such as "New project". */
  readonly name: string
  /** Whether it stands below the rows of a card, and not beside other cards. */
  readonly isRow?: boolean
  /** Where it stands, when that does not follow from what is around it. */
  readonly className?: string
  readonly onPress: () => void
}

/** The place of the next one, after the last of them. A press creates it. */
export const Create: FC<CreateProps> = ({ name, isRow, className = '', onPress }) => (
  <Button data-row={isRow || undefined} className={`${styles.create} ${className}`} onPress={onPress}>
    <Icon name="plus" />
    <span>{name}</span>
  </Button>
)
