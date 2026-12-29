import type { FC } from 'react'
import { Button, TreeItem, TreeItemContent } from 'react-aria-components'

import { Icon } from '@components/controls'
import { FileIcon, nameOf } from '@records/codebase'
import type { namesColour } from '@records/git'
import styles from '../code-panel.module.css'
import type { Row } from './rows'

export interface FileRowProps {
  readonly row: Row
  readonly open: ReadonlySet<string>
  /** The way of the row whose menu is open. */
  readonly menuPath?: string
  readonly colourOf: (path: string) => ReturnType<typeof namesColour>
}

/** A file, or a folder with what is in it. */
export const FileRow: FC<FileRowProps> = ({ row: { path, title, isFolder, rows }, ...props }) => {
  const isOpen = props.open.has(path)
  return (
    <TreeItem
      id={path}
      textValue={title}
      hasChildItems={isFolder}
      data-menu={props.menuPath === path || undefined}
      className={styles.row}
    >
      <TreeItemContent>
        {isFolder ? (
          <Button slot="chevron" className={styles.chevron}>
            <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
          </Button>
        ) : (
          <span className={styles.chevron} />
        )}
        <FileIcon name={nameOf(path)} isFolder={isFolder} isOpen={isOpen} />
        <span className={styles.name} data-change={props.colourOf(path)}>
          {title}
        </span>
      </TreeItemContent>
      {rows.map((row) => (
        <FileRow key={row.path} row={row} {...props} />
      ))}
    </TreeItem>
  )
}
