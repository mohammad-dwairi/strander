import type { FC, ReactNode } from 'react'
import { TreeItem, TreeItemContent } from 'react-aria-components'

import { Chevron, treeStyles } from '@components/lists'
import styles from '../contents.module.css'

export interface FixedRowProps {
  readonly id: string
  readonly name: string
  readonly icon: ReactNode
  readonly isOpen?: boolean
  /** Whether its menu is open. */
  readonly hasMenu: boolean
  /** The rows in it. */
  readonly children?: ReactNode
}

/** A row of Strander's own, which stays where it is. */
export const FixedRow: FC<FixedRowProps> = ({ id, name, icon, isOpen = false, hasMenu, children }) => (
  <TreeItem
    id={id}
    textValue={name}
    data-fixed
    data-menu={hasMenu || undefined}
    className={`${treeStyles.row} ${styles.row}`}
  >
    <TreeItemContent>
      <Chevron isOpen={children ? isOpen : undefined} />
      {icon}
      <span className={treeStyles.name}>{name}</span>
    </TreeItemContent>
    {children}
  </TreeItem>
)
