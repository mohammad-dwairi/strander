import type { FC } from 'react'

import type { Project } from '@ipc/types/project'
import { Mark, useProjects } from '@records/project'
import cards from '../cards/cards.module.css'
import own from './workspaces.module.css'

interface LastProjectsProps {
  readonly workspaceId: string
  readonly recentFirst: (workspaceId: string, projects: readonly Project[]) => readonly Project[]
}

const MOST = 3

/** The projects of a workspace that the person opened last. */
export const LastProjects: FC<LastProjectsProps> = ({ workspaceId, recentFirst }) => {
  const { data: projects } = useProjects(workspaceId)
  if (!projects) {
    return null
  }
  return (
    <span className={own.projects}>
      <span className={cards.heading}>Opened last</span>
      {projects.length === 0 && (
        <span data-none className={own.project}>
          <i />
          <span>No projects yet</span>
        </span>
      )}
      {recentFirst(workspaceId, projects)
        .slice(0, MOST)
        .map(({ id, colour, details: { name } }) => (
          <span key={id} className={own.project}>
            <Mark name={name} colour={colour} size={20} />
            <span className={cards.name}>{name}</span>
          </span>
        ))}
    </span>
  )
}
