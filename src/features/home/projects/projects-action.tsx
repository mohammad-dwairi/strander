import type { FC } from 'react'

import { Button } from '@components/controls'
import type { PartSize } from '@records/workspace'
import { mostProjects, type ProjectsProps } from './projects'

interface ProjectsActionProps extends Pick<ProjectsProps, 'onShowAll'> {
  readonly size: PartSize
  /** How many projects there are. */
  readonly count: number
}

/** The way to all projects, beside the title where it is not below them. */
export const ProjectsAction: FC<ProjectsActionProps> = ({ size, count, onShowAll }) =>
  size !== 'large' &&
  count > mostProjects(size) && (
    <Button kind="quiet" aria-label={`All ${count} projects`} onPress={onShowAll}>{`All ${count}`}</Button>
  )
