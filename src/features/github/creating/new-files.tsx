import type { FC } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { PullRequestFiles } from '@ipc/types/pull-request-files'
import { NewFile } from './new-file'
import styles from './new-pull-request.module.css'

interface NewFilesProps extends PullRequestFiles {
  readonly codebase: CodebaseOfProject
  readonly branch: string
  readonly into: string
  /** The last commit of the branch. */
  readonly head: string
}

export const NewFiles: FC<NewFilesProps> = ({ files, isCut, ...rest }) => (
  <section>
    <h2 className={styles.heading}>Files</h2>
    {files.length === 0 ? (
      <p className={styles.quiet}>It changes no files.</p>
    ) : (
      <ul aria-label="Files" className={styles.rows}>
        {files.map((file) => (
          <NewFile key={file.path} file={file} {...rest} />
        ))}
      </ul>
    )}
    {isCut && (
      <p className={styles.more}>It changes more files than these. GitHub shows all of them once it is there.</p>
    )}
  </section>
)
