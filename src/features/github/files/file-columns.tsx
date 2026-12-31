import { type CSSProperties, type FC, type ReactNode, useMemo } from 'react'

import { ResizeHandle, useKeptSize } from '@components/controls'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import { nameOf } from '@records/codebase'
import { count } from '@records/words'
import { FileHead } from './file-head'
import { FileTree } from './file-tree'
import styles from './files.module.css'
import { filesIn, treeOf } from './tree'
import type { ViewedFiles } from './viewed-files'

export interface FileColumnsProps {
  /** What the files are of, such as "pull request". */
  readonly of: string
  readonly files: readonly FileOfPullRequest[]
  /** Whether there are more than these. */
  readonly isCut: boolean
  /** The way of the chosen file, or nothing for the first one. */
  readonly path?: string
  readonly onPath: (path: string) => void
  readonly viewed?: ViewedFiles
  /** What was changed in a file. */
  readonly diffOf: (file: FileOfPullRequest) => ReactNode
}

/** Changed files in their folders, and beside them what was changed in the chosen one. */
export const FileColumns: FC<FileColumnsProps> = ({ of, files, isCut, path, onPath, viewed, diffOf }) => {
  // It is as wide for the files of a commit as for those of a pull request.
  const width = useKeptSize('width-changed-files', 280, 160, 640)
  const rows = useMemo(() => treeOf(files), [files])
  // A remark can be about a file that is as it was again.
  const shown = path === undefined ? filesIn(rows).at(0) : files.find((file) => file.path === path)
  const done = viewed && files.filter((file) => viewed.of(file.path) === 'viewed').length
  return (
    <div className={styles.columns} style={{ '--width-files': `${width.size}px` } as CSSProperties}>
      <div className={styles.files}>
        <p role="status" className={styles.count}>
          {done === undefined ? count(files.length, 'file') : `${done} of ${count(files.length, 'file')} viewed`}
        </p>
        {files.length === 0 ? (
          <p className={styles.note}>It changes no files.</p>
        ) : (
          <FileTree label={`Files of the ${of}`} rows={rows} path={shown?.path} onPath={onPath} viewed={viewed} />
        )}
        {isCut && <p className={styles.note}>It changes more files than these. Open it on GitHub to see all.</p>}
      </div>
      <div className={styles.diff}>
        <ResizeHandle label="Resize the files" side="left" property="--width-files" isOnLine {...width} />
        {shown ? (
          <>
            <FileHead file={shown} viewed={viewed} />
            {diffOf(shown)}
          </>
        ) : (
          path !== undefined && (
            <p className={styles.note}>
              This {of} does not change {nameOf(path)} any more.
            </p>
          )
        )}
      </div>
    </div>
  )
}
