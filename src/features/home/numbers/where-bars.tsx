import type { FC } from 'react'

import type { PlaceOfWork } from '@ipc/types/place-of-work'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import styles from './numbers.module.css'

interface WhereBarsProps {
  /** The place with the most changes first. */
  readonly places: readonly PlaceOfWork[]
  readonly workspace: Workspace
  readonly projects: readonly Project[]
}

const MOST = 5

/** Where the most was done, each place in the colour of its project. */
export const WhereBars: FC<WhereBarsProps> = ({ places, workspace, projects }) => {
  const named = places.flatMap(({ projectId, changes }) => {
    const project = projects.find(({ id }) => id === projectId)
    if (projectId === null) {
      return { id: workspace.id, name: workspace.name, ground: 'var(--line-field)', changes }
    }
    return project
      ? { id: project.id, name: project.details.name, ground: `var(--project-${project.colour})`, changes }
      : []
  })
  const most = Math.max(...named.map(({ changes }) => changes))
  return (
    <ul aria-label="Where" className={styles.where}>
      {named.slice(0, MOST).map(({ id, name, ground, changes }) => (
        <li key={id}>
          <span>{name}</span>
          <span aria-hidden>
            <i style={{ width: `${(100 * changes) / most}%`, background: ground }} />
          </span>
          <b>{changes}</b>
        </li>
      ))}
    </ul>
  )
}
