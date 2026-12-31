import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '../icon'
import { Menu } from '../menu'
import styles from './tab-row.module.css'

/** How wide its button is, with two digits. */
export const MORE_WIDTH = 56

interface MoreTabsProps {
  /** Says how many they are, such as "3 more tabs". */
  readonly label: string
  readonly count: number
  /** An item of a menu for each. */
  readonly children: ReactNode
}

/** The way to the tabs that find no room in their row. */
export const MoreTabs: FC<MoreTabsProps> = ({ label, count, children }) => (
  <Menu
    label={label}
    trigger={
      <Button aria-label={label} className={styles.more}>
        +{count}
        <Icon name="chevron-down" />
      </Button>
    }
  >
    {children}
  </Menu>
)
