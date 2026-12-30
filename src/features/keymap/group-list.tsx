import type { FC } from 'react'
import { Button } from 'react-aria-components'

import styles from './keymap-dialog.module.css'

interface GroupListProps {
  readonly names: readonly string[]
  /** The one that is shown, or nothing while something is looked for in all of them. */
  readonly shown?: string
  readonly onShow: (name: string) => void
}

/** The groups of actions, of which one is shown at a time. */
export const GroupList: FC<GroupListProps> = ({ names, shown, onShow }) => (
  <nav aria-label="Groups" className={styles.groups}>
    {names.map((name) => (
      <Button
        key={name}
        aria-current={name === shown || undefined}
        className={styles.group}
        onPress={() => onShow(name)}
      >
        {name}
      </Button>
    ))}
  </nav>
)
