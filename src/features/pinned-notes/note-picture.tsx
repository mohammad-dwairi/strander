import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { PinnedNoteDetails } from '@ipc/types/pinned-note-details'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import { WorkspaceMark } from '@records/workspace'
import styles from './note-picture.module.css'

interface NotePictureProps {
  readonly workspace: Workspace
  readonly project?: Project
  readonly details: PinnedNoteDetails
}

/** The note as it will stand at the top of its page. */
export const NotePicture: FC<NotePictureProps> = ({ workspace, project, details }) => (
  <div className={styles.page}>
    <div className={styles.name}>
      {project ? (
        <Mark name={project.details.name} colour={project.colour} size={20} />
      ) : (
        <WorkspaceMark workspace={workspace} size={20} />
      )}
      <span>{project?.details.name ?? (workspace.isPersonal ? 'Home' : workspace.name)}</span>
    </div>
    <div className={styles.note}>
      <Icon name="note" />
      <div>
        <p className={styles.title}>{details.title || 'Your note'}</p>
        <p className={styles.text}>{details.text}</p>
      </div>
    </div>
  </div>
)
