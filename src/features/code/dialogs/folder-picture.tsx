import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { Mark } from '@records/project'
import styles from './folder-picture.module.css'

export interface FolderPictureProps {
  /** The project that the folder is linked to. */
  readonly project?: Project
}

/** A folder on this Mac, linked to the project. */
export const FolderPicture: FC<FolderPictureProps> = ({ project }) => (
  <div className={styles.link}>
    <div className={styles.card}>
      <span className={styles.name}>
        <Icon name="folder" />
        <span>Your code</span>
      </span>
      <span className={styles.what}>A folder on this Mac</span>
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
        <Icon name="code" />
        <Icon name="commit" />
        <Icon name="pull-request" />
      </span>
    </div>
  </div>
)
