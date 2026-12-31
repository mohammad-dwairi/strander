import type { FC, ReactNode } from 'react'

import { Icon } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { Mark } from '@records/project'
import styles from './folder-picture.module.css'

export interface FolderPictureProps {
  /** The project that the folder is linked to. */
  readonly project?: Project
  /** The name of the folder, and where it is. */
  readonly name?: string
  readonly where?: string
  /** The icons of what the project gets, for a folder that is no codebase. */
  readonly gets?: ReactNode
}

/** A folder on this Mac, linked to the project. */
export const FolderPicture: FC<FolderPictureProps> = ({
  project,
  name = 'Your code',
  where = 'A folder on this Mac',
  gets
}) => (
  <div className={styles.link} data-of={gets ? 'folder' : 'code'}>
    <div className={styles.card}>
      <span className={styles.name}>
        <Icon name="folder" />
        <span>{name}</span>
      </span>
      <span className={styles.what}>{where}</span>
    </div>
    <span className={styles.sign}>
      <Icon name="link" />
    </span>
    <div className={styles.card}>
      <span className={styles.name}>
        {project && <Mark name={project.details.name} colour={project.colour} size={20} />}
        <span>{project?.details.name ?? 'Your project'}</span>
      </span>
      <span className={styles.gets}>
        {gets ?? (
          <>
            <Icon name="code" />
            <Icon name="commit" />
            <Icon name="pull-request" />
          </>
        )}
      </span>
    </div>
  </div>
)
