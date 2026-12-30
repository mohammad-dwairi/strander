import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { IconButton } from '@components/controls'
import type { ItemSummary } from '@ipc/types/item-summary'
import { KindIcon } from '@records/item'
import styles from './details.module.css'

export interface LinkedItemsProps {
  /** Names the list to assistive technology, where nothing else does. */
  readonly label?: string
  readonly items: readonly ItemSummary[]
  readonly onOpen: (id: string) => void
  readonly onRemove: (id: string) => void
}

/** The items that something is linked to, each with what removes the link. */
export const LinkedItems: FC<LinkedItemsProps> = ({ label, items, onOpen, onRemove }) => (
  <ul aria-label={label} className={styles.list}>
    {items.map(({ id, kind, title }) => (
      <li key={id} className={styles.link}>
        <Button className={styles.row} onPress={() => onOpen(id)}>
          <KindIcon kind={kind} />
          <span className={styles.name}>{title}</span>
        </Button>
        <span className={styles.unlink}>
          <IconButton icon="close" label="Remove the link" of={title} onPress={() => onRemove(id)} />
        </span>
      </li>
    ))}
  </ul>
)
