import { type FC, type KeyboardEvent, useState } from 'react'
import { type Key, ListLayout, Tree, Virtualizer } from 'react-aria-components'

import { ROW_HEIGHT, rowOf, treeStyles } from '@components/lists'
import styles from './files.module.css'
import { filesIn, foldersIn, type TreeRow } from './tree'
import { TreeRowView } from './tree-row-view'
import type { ViewedFiles } from './viewed-files'

interface FileTreeProps {
  readonly label: string
  readonly rows: readonly TreeRow[]
  /** The way of the file on screen. */
  readonly path?: string
  readonly onPath: (path: string) => void
  readonly viewed?: ViewedFiles
}

/** The changed files in their folders, which are all open at first. */
export const FileTree: FC<FileTreeProps> = ({ label, rows, path, onPath, viewed }) => {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const folders = foldersIn(rows)
  const isFolder = (key: Key) => String(key).endsWith('/')
  const toggle = (id: string) =>
    setClosed((closed) => (closed.has(id) ? without(closed, id) : new Set([...closed, id])))
  const onKey = (event: KeyboardEvent) => {
    const row = event.key === ' ' && (event.target as HTMLElement).role === 'row' ? rowOf(event.target) : undefined
    const file = row && filesIn(rows).find(({ path }) => path === row.id)
    if (file && viewed) {
      viewed.onMark(file, viewed.of(file.path) !== 'viewed')
      event.preventDefault()
      event.stopPropagation()
    }
  }
  return (
    // The space bar marks the file of a row, as it chooses one for a commit.
    <div className={styles.rows} onKeyDownCapture={onKey}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <Tree
          aria-label={label}
          className={treeStyles.list}
          selectionMode="single"
          selectionBehavior="replace"
          disallowEmptySelection
          disabledBehavior="selection"
          disabledKeys={folders}
          selectedKeys={path === undefined ? [] : [path]}
          onSelectionChange={(keys) => {
            const [key] = keys === 'all' ? [] : keys
            if (key !== undefined) {
              onPath(String(key))
            }
          }}
          onAction={(key) => isFolder(key) && toggle(String(key))}
          expandedKeys={folders.filter((id) => !closed.has(id))}
          onExpandedChange={(open) => setClosed(new Set(folders.filter((id) => !open.has(id))))}
        >
          {rows.map((row) => (
            <TreeRowView key={row.id} row={row} closed={closed} viewed={viewed} />
          ))}
        </Tree>
      </Virtualizer>
    </div>
  )
}

const without = (all: ReadonlySet<string>, one: string) => new Set([...all].filter((id) => id !== one))
