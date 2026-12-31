import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, Menu, MenuItem } from '@components/controls'
import { count } from '@records/words'
import type { Tab } from './tab'
import styles from './tabs.module.css'

export interface MoreTabsProps {
  /** The tabs that find no room in the row. */
  readonly tabs: readonly Tab[]
  readonly onOpen: (id: string) => void
}

/** The way to the tabs that find no room, which says how many they are. */
export const MoreTabs: FC<MoreTabsProps> = ({ tabs, onOpen }) => {
  const label = count(tabs.length, 'more tab')
  return (
    <Menu
      label={label}
      trigger={
        <Button aria-label={label} className={styles.more}>
          +{tabs.length}
          <Icon name="chevron-down" />
        </Button>
      }
    >
      {tabs.map(({ id, icon, title, part = '', of }) => (
        <MenuItem key={id} id={id} icon={icon} name={title + part} detail={of} onAction={() => onOpen(id)} />
      ))}
    </Menu>
  )
}
