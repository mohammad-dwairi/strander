import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { nameOf, useCodeFolders } from '@records/codebase'
import { type ChangeColour, namesColour } from '@records/git'
import { errorWords } from '@records/words'
import type { CodePanelProps } from '../code-panel'
import styles from '../code-panel.module.css'
import { FileTree, type FileTreeProps } from './file-tree'
import { RowMenu } from './row-menu'

export interface FilesProps extends Pick<
  FileTreeProps,
  'openPath' | 'onOpen' | 'newEntry' | 'isAsking' | 'open' | 'onOpenFolders' | 'asked'
> {
  readonly codebase: CodebaseOfProject
  readonly name: string
  readonly colours: ReadonlyMap<string, ChangeColour>
  /** The ways of what Git ignores. */
  readonly ignored?: readonly string[]
  readonly onCreate: CodePanelProps['onCreate']
  readonly onRename: CodePanelProps['onRename']
  readonly onDelete: CodePanelProps['onDelete']
}

/** The files of a codebase, in the colours of what was done to them since the last commit. */
export const Files: FC<FilesProps> = ({ codebase, name, colours, ignored, onCreate, onRename, onDelete, ...tree }) => {
  const { data, error, refetch } = useCodeFolders(codebase, [...tree.open])
  const allIgnored = new Set(ignored)
  return (
    <>
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
        </div>
      )}
      <FileTree
        {...tree}
        label={`Files of ${name}`}
        folders={data}
        colourOf={(path) => namesColour(colours, allIgnored, path)}
        onKey={(key, targets) => {
          if (key === 'delete') {
            onDelete(targets)
          } else if (key === 'rename' && targets.length === 1) {
            onRename(targets[0])
          }
        }}
        menuOf={(menu) => (
          <RowMenu
            {...menu}
            name={menu.path ? nameOf(menu.path) : name}
            onCreate={onCreate}
            onRename={onRename}
            onDelete={onDelete}
          />
        )}
      />
    </>
  )
}
