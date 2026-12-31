import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from './tree-row.module.css'

interface ChevronProps {
  /** Nothing for a row with nothing in it, which only keeps the place of the button free. */
  readonly isOpen?: boolean
}

/** What opens and closes a row of a tree, in front of its name. */
export const Chevron: FC<ChevronProps> = ({ isOpen }) =>
  isOpen === undefined ? (
    <span className={styles.chevron} />
  ) : (
    <Button slot="chevron" className={styles.chevron}>
      <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
    </Button>
  )
