import type { FC } from 'react'
import { Tree } from 'react-aria-components'

import type { CodeFolder } from '@ipc/types/code-folder'
import { FileRow } from './file-row'
import styles from './folder-tree.module.css'
import { foldersIn, rowsOf } from './rows'

export interface FolderTreeProps {
  readonly label: string
  /** What is in the folders that are open, by their ways, of which the folders alone are shown. */
  readonly folders: readonly CodeFolder[]
  /** What the rows are called that are whole folders of the Mac, by their ways. */
  readonly titles: ReadonlyMap<string, string>
  readonly open: ReadonlySet<string>
  readonly onOpenFolders: (open: ReadonlySet<string>) => void
  /** The way of the one that is chosen. */
  readonly chosen?: string
  readonly onChoose: (path?: string) => void
  /** The ways of what cannot be chosen. */
  readonly isRefused: (path: string) => boolean
}

/** Folders to choose one of, as they are on the disk. */
export const FolderTree: FC<FolderTreeProps> = ({
  label,
  folders,
  titles,
  open,
  onOpenFolders,
  chosen,
  onChoose,
  isRefused
}) => {
  const rows = rowsOf(
    folders.map((folder) => ({ ...folder, entries: folder.entries.filter(({ isFolder }) => isFolder) })),
    open,
    titles
  )
  return (
    <Tree
      aria-label={label}
      className={styles.folders}
      selectionMode="single"
      selectionBehavior="replace"
      disabledBehavior="selection"
      disabledKeys={foldersIn(rows).flatMap(([path]) => (isRefused(path) ? path : []))}
      selectedKeys={chosen === undefined ? [] : [chosen]}
      onSelectionChange={(keys) => onChoose(keys === 'all' ? undefined : ([...keys] as string[])[0])}
      expandedKeys={open}
      onExpandedChange={(keys) => onOpenFolders(new Set([...keys].map(String)))}
    >
      {rows.map((row) => (
        <FileRow key={row.path} row={row} open={open} isRoot={(path) => titles.has(path)} isRefused={isRefused} />
      ))}
    </Tree>
  )
}
