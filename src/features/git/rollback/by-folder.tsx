import { type FC, useMemo, useState } from 'react'
import { Button, ListLayout, Tree, TreeItem, TreeItemContent, Virtualizer } from 'react-aria-components'

import { Icon } from '@components/controls'
import type { GitChange } from '@ipc/types/git-change'
import { FileIcon, foldersTo, nameOf } from '@records/codebase'
import { changeWords, colourOf } from '@records/git'
import git from '../git.module.css'
import styles from './rollback.module.css'

const ROW_HEIGHT = 24

/** The folder of the codebase itself. No way of a file is like it. */
const TOP = '/'

interface ByFolderProps {
  readonly changes: readonly GitChange[]
}

/** Many files below the folders that they are in, of which the first is open. */
export const ByFolder: FC<ByFolderProps> = ({ changes }) => {
  const folders = useMemo(() => {
    const all = new Map<string, GitChange[]>()
    for (const change of changes) {
      const folder = foldersTo(change.path).at(-1) ?? TOP
      const files = all.get(folder)
      if (files) {
        files.push(change)
      } else {
        all.set(folder, [change])
      }
    }
    return [...all]
      .map(([folder, files]) => ({ id: `${folder}/`, folder, files }))
      .sort((a, b) => a.folder.localeCompare(b.folder, undefined, { numeric: true }))
  }, [changes])
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set([folders[0].id]))
  return (
    <div className={styles.files} data-many>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <Tree
          aria-label="Files"
          className={git.list}
          expandedKeys={open}
          onExpandedChange={(keys) => setOpen(new Set([...keys].map(String)))}
        >
          {folders.map(({ id, folder, files }) => (
            <TreeItem key={id} id={id} textValue={folder} hasChildItems className={git.row}>
              <TreeItemContent>
                <Button slot="chevron" className={git.chevron}>
                  <Icon name={open.has(id) ? 'chevron-down' : 'chevron-right'} />
                </Button>
                <Icon name="folder" />
                <span className={styles.folder}>{folder}</span>
                <span className={styles.count}>{files.length}</span>
              </TreeItemContent>
              {files.map(({ path, kind }) => (
                <TreeItem key={path} id={path} textValue={path} className={git.row}>
                  <TreeItemContent>
                    <span className={git.chevron} />
                    <FileIcon name={nameOf(path)} />
                    <span className={git.file} data-change={colourOf(kind)}>
                      {nameOf(path)}
                    </span>
                    <span className={`${git.kind} ${styles.end}`}>{changeWords[kind]}</span>
                  </TreeItemContent>
                </TreeItem>
              ))}
            </TreeItem>
          ))}
        </Tree>
      </Virtualizer>
    </div>
  )
}
