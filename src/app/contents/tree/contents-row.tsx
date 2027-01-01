import type { FC } from 'react'
import { Button, TreeItem, TreeItemContent } from 'react-aria-components'

import { Icon } from '@components/controls'
import { Chevron, treeStyles } from '@components/lists'
import { AgentHere } from '@features/agents'
import type { Row } from '@records/folder'
import { KindIcon } from '@records/item'
import styles from '../contents.module.css'

/** Opens the menu of a row below one of its buttons, or alone what can be created in it. */
export type OpenRowMenu = (id: string, button: Element, isNew?: boolean) => void

export interface ContentsRowProps {
  readonly row: Row
  readonly isOpen: (id: string) => boolean
  /** The id of the row whose menu is open. */
  readonly menuId?: string
  readonly onMenu: OpenRowMenu
}

/** The row of a folder with all that is in it, or of an item. */
export const ContentsRow: FC<ContentsRowProps> = ({ row, ...shared }) => {
  const { isOpen, menuId, onMenu } = shared
  const { id } = row
  const name = row.folder ? row.folder.name : row.item.title
  const inner = row.folder ? row.rows : []
  return (
    <TreeItem
      id={id}
      textValue={name}
      hasChildItems={inner.length > 0}
      data-menu={menuId === id || undefined}
      className={`${treeStyles.row} ${styles.row}`}
    >
      <TreeItemContent>
        <Chevron isOpen={inner.length > 0 ? isOpen(id) : undefined} />
        {row.folder ? <Icon name="folder" /> : <KindIcon kind={row.item.kind} />}
        <span className={treeStyles.name}>{name}</span>
        {!row.folder && (row.item.hasNewVersion || row.item.hasNewAnswer) && (
          <span role="img" aria-label={row.item.hasNewVersion ? 'New version' : 'New answer'} className={styles.news} />
        )}
        {!row.folder && <AgentHere id={id} />}
        <span className={styles.actions}>
          <Button slot="drag" aria-label={`Drag ${name}`} className={`${styles.action} ${styles.grip}`}>
            <Icon name="grip" />
          </Button>
          {row.folder && (
            <Button
              aria-label={`New in ${name}`}
              aria-haspopup="menu"
              className={styles.action}
              onPress={({ target }) => onMenu(id, target, true)}
            >
              <Icon name="plus" />
            </Button>
          )}
          <Button
            aria-label={`Actions for ${name}`}
            aria-haspopup="menu"
            className={styles.action}
            onPress={({ target }) => onMenu(id, target)}
          >
            <Icon name="more" />
          </Button>
        </span>
      </TreeItemContent>
      {inner.map((row) => (
        <ContentsRow key={row.id} row={row} {...shared} />
      ))}
    </TreeItem>
  )
}
