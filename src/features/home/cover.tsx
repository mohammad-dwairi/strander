import type { FC } from 'react'

import { Announcements } from '@features/announcements'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { WorkspaceMark } from '@records/workspace'
import styles from './cover.module.css'

interface CoverProps {
  readonly workspace: Workspace
  /** The projects whose cards stand first below it, or none while these are not there. */
  readonly projects: readonly Project[]
  /** Whether there is nothing in it yet, so that the strands wait for their projects. */
  readonly isNew: boolean
  readonly now: Date
}

/** The cards that stand beside each other. */
const MOST_STRANDS = 3

/**
 * The top of the page of a workspace: its name and what is announced there. A cable comes in at the right, with a strand
 * down to each of the first cards, in the colour of its project.
 */
export const Cover: FC<CoverProps> = ({ workspace, projects, isNew, now }) => {
  const { id: workspaceId, name } = workspace
  const strands = isNew
    ? Array.from({ length: MOST_STRANDS }, () => undefined)
    : projects.slice(0, MOST_STRANDS).map(({ colour }) => `var(--project-${colour})`)
  return (
    <div className={styles.cover}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <WorkspaceMark workspace={workspace} size={40} />
          <h1 className={`selectable ${styles.name}`}>{name}</h1>
        </header>
        <div className={styles.announcements}>
          <Announcements workspaceId={workspaceId} projectId={null} now={now} />
        </div>
        {strands.length > 0 && (
          <div aria-hidden data-waiting={isNew || undefined} className={styles.strands}>
            {strands.map((colour, at) => (
              <i key={at} data-at={at} style={{ borderColor: colour }} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
