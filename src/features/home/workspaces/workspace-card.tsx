import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import { usePulse } from '@records/pulse'
import { count } from '@records/tracker'
import cards from '../cards/cards.module.css'
import { useNeeds } from '../use-needs'
import { LastProjects } from './last-projects'
import own from './workspaces.module.css'

interface WorkspaceCardProps {
  readonly workspace: Workspace
  readonly now: Date
  /** Puts the projects that were open last first. Without it none are named. */
  readonly recentFirst?: (workspaceId: string, projects: readonly Project[]) => readonly Project[]
  readonly onEnter: () => void
}

/** A workspace with how much waits for the person there. */
export const WorkspaceCard: FC<WorkspaceCardProps> = ({ workspace: { id, name }, now, recentFirst, onEnter }) => {
  const { data: pulse } = usePulse(id, now)
  const needs = useNeeds(id, pulse, now)
  const waiting =
    needs.count > 0
      ? `${count(needs.count, 'thing')} ${needs.count === 1 ? 'needs' : 'need'} you`
      : 'Nothing waits for you'
  return (
    <Button data-large={recentFirst ? true : undefined} className={`${cards.press} ${own.card}`} onPress={onEnter}>
      <span className={own.named}>
        <Mark name={name} size="large" />
        <span className={own.words}>
          <span className={own.name}>{name}</span>
          <span className={cards.about}>{pulse && waiting}</span>
        </span>
      </span>
      {recentFirst && <LastProjects workspaceId={id} recentFirst={recentFirst} />}
    </Button>
  )
}
