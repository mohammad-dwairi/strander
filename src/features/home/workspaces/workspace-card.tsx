import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import cards from '../cards/cards.module.css'
import { LastProjects } from './last-projects'
import { useWaiting } from './use-waiting'
import own from './workspaces.module.css'

interface WorkspaceCardProps {
  readonly workspace: Workspace
  readonly now: Date
  /** Puts the projects that were open last first. Without it none are named. */
  readonly recentFirst?: (workspaceId: string, projects: readonly Project[]) => readonly Project[]
  readonly onEnter: () => void
}

/** A workspace with how much waits for the person there. */
export const WorkspaceCard: FC<WorkspaceCardProps> = ({ workspace, now, recentFirst, onEnter }) => {
  const waiting = useWaiting(workspace, now)
  return (
    <Button data-large={recentFirst ? true : undefined} className={`${cards.press} ${own.card}`} onPress={onEnter}>
      <span className={own.named}>
        <Mark name={workspace.name} size={32} />
        <span className={own.words}>
          <span className={own.name}>{workspace.name}</span>
          <span data-tone={waiting?.tone} className={cards.about}>
            {waiting?.words}
          </span>
        </span>
      </span>
      {recentFirst && <LastProjects workspaceId={workspace.id} recentFirst={recentFirst} />}
    </Button>
  )
}
