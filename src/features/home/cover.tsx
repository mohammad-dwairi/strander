import type { FC } from 'react'

import { Announcements } from '@features/announcements'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import styles from './cover.module.css'

interface CoverProps {
  readonly workspace: Workspace
  /** The projects whose cards stand first below it, or none while these are not there. */
  readonly projects: readonly Project[]
  readonly now: Date
}

/** The cards that stand beside each other. */
const MOST_STRANDS = 3

/**
 * The top of the page of a workspace: its name and what is announced there. A cable comes in at the right, with a strand
 * down to each of the first cards, in the colour of its project.
 */
export const Cover: FC<CoverProps> = ({ workspace: { id: workspaceId, name }, projects, now }) => (
  <div className={styles.cover}>
    <div className={styles.inner}>
      <header className={styles.header}>
        <Mark name={name} size="large" />
        <h1 className={`selectable ${styles.name}`}>{name}</h1>
      </header>
      <div className={styles.announcements}>
        <Announcements workspaceId={workspaceId} projectId={null} now={now} />
      </div>
      {projects.length > 0 && (
        <div aria-hidden className={styles.strands}>
          {projects.slice(0, MOST_STRANDS).map(({ id, colour }, at) => (
            <i key={id} data-at={at} style={{ borderColor: `var(--mark-${colour})` }} />
          ))}
        </div>
      )}
    </div>
  </div>
)
