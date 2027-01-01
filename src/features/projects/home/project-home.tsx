import type { FC, ReactNode } from 'react'

import { Button, Icon } from '@components/controls'
import { PinnedNotes } from '@features/pinned-notes'
import { Pins } from '@features/pins'
import type { Pin } from '@ipc/types/pin'
import type { Project } from '@ipc/types/project'
import { useAiAccess } from '@records/ai-access'
import { Mark } from '@records/project'
import { sentenceMoment } from '@records/words'
import { Beginnings, type BeginningsProps } from './beginnings'
import styles from './project-home.module.css'

export interface ProjectHomeProps {
  readonly project: Project
  readonly now: Date
  readonly onOpenPin: (pin: Pin) => void
  /** Leads to what the person wrote for AI, in the settings. */
  readonly onShowInstructions: () => void
  /** What a person can begin with, for as long as the project has nothing in it. */
  readonly beginnings?: BeginningsProps
  /** What the project holds. */
  readonly children: ReactNode
}

/**
 * The home page of a project: its name, what it is about, and what it holds. The project itself is changed in its
 * settings alone, so that the page is the same for who only reads it.
 */
export const ProjectHome: FC<ProjectHomeProps> = ({
  project,
  now,
  onOpenPin,
  onShowInstructions,
  beginnings,
  children
}) => {
  const { name, description, instructions } = project.details
  const { data: access } = useAiAccess()
  // No app gets them then.
  const isClosed = access?.places.find(({ projectId }) => projectId === project.id)?.isOpen === false
  const place = { workspaceId: project.workspaceId, projectId: project.id }
  return (
    <div className={styles.room}>
      <div className={styles.page}>
        <header className={styles.header}>
          <Mark name={name} colour={project.colour} size={40} />
          <h1 className={`selectable ${styles.name}`}>{name}</h1>
        </header>
        {description && <p className={`selectable ${styles.description}`}>{description}</p>}
        {instructions && !isClosed && (
          <div className={styles.instructions}>
            <Icon name="agent" />
            <span>AI apps get your instructions for this project.</span>
            <Button kind="quiet" onPress={onShowInstructions}>
              Show instructions
            </Button>
          </div>
        )}
        <div className={styles.notes}>
          <PinnedNotes {...place} now={now} />
        </div>
        {beginnings ? (
          <>
            <p className={styles.nothing}>Nothing is in this project yet. Begin with whatever you have in mind.</p>
            <Beginnings {...beginnings} />
          </>
        ) : (
          <>
            <div className={styles.parts}>
              <Pins {...place} onOpen={onOpenPin} />
              {children}
            </div>
            <p className={styles.dates}>
              Started {sentenceMoment(project.createdAt, now)}, last changed {sentenceMoment(project.updatedAt, now)}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
