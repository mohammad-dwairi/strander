import { type FC, Fragment, type ReactNode } from 'react'

import styles from './file-path.module.css'

export interface FilePathProps {
  /** The name of the codebase. */
  readonly codebase: string
  readonly path: string
  /** What is known of it, at the end. */
  readonly children?: ReactNode
}

/** Where the file on screen is, from its codebase to its name. */
export const FilePath: FC<FilePathProps> = ({ codebase, path, children }) => (
  <div role="group" aria-label="Path of the file" className={styles.path}>
    <span className={styles.codebase}>{codebase}</span>
    {path.split('/').map((step, depth) => (
      <Fragment key={depth}>
        <span aria-hidden>›</span>
        <span className={styles.step}>{step}</span>
      </Fragment>
    ))}
    {children && <span className={styles.about}>{children}</span>}
  </div>
)
