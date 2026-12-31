import type { FC } from 'react'
import { TreeItem, TreeItemContent } from 'react-aria-components'

import { Icon } from '@components/controls'
import { Chevron, treeStyles } from '@components/lists'
import { gitStyles } from '@features/git'
import { FileIcon, nameOf } from '@records/codebase'
import { changeWords, colourOf } from '@records/git'
import styles from './files.module.css'
import type { TreeRow } from './tree'
import type { ViewedFiles } from './viewed-files'

interface TreeRowViewProps {
  readonly row: TreeRow
  /** The ids of the folders that are closed. */
  readonly closed: ReadonlySet<string>
  readonly viewed?: ViewedFiles
}

/** A folder with what is in it, or a file with what happened to it and whether the person is done with it. */
export const TreeRowView: FC<TreeRowViewProps> = ({ row: { id, title, file, rows }, closed, viewed }) => {
  if (!file) {
    const isOpen = !closed.has(id)
    return (
      <TreeItem id={id} textValue={title} hasChildItems className={treeStyles.row}>
        <TreeItemContent>
          <Chevron isOpen={isOpen} />
          <FileIcon name={nameOf(title)} isFolder isOpen={isOpen} />
          <span className={treeStyles.name} title={title}>
            {title}
          </span>
        </TreeItemContent>
        {rows.map((row) => (
          <TreeRowView key={row.id} row={row} closed={closed} viewed={viewed} />
        ))}
      </TreeItem>
    )
  }
  const mark = viewed?.of(id)
  return (
    <TreeItem
      id={id}
      textValue={`${title}, ${changeWords[file.kind]}`}
      data-viewed={mark === 'viewed' || undefined}
      className={`${treeStyles.row} ${styles.row}`}
    >
      <TreeItemContent>
        <Chevron />
        <FileIcon name={title} />
        <span className={gitStyles.file} data-change={colourOf(file.kind)} title={title}>
          {title}
        </span>
        <span className={styles.end}>
          {/* Most are only modified, and the colour of the name says it too. */}
          {file.kind !== 'modified' && <span className={gitStyles.kind}>{changeWords[file.kind]}</span>}
          {viewed && (
            <span
              role="img"
              aria-label={mark === 'viewed' ? 'Viewed' : 'Not viewed'}
              data-viewed={mark === 'viewed' || undefined}
              className={styles.state}
            >
              <Icon name={mark === 'viewed' ? 'check' : 'circle'} />
            </span>
          )}
        </span>
      </TreeItemContent>
    </TreeItem>
  )
}
