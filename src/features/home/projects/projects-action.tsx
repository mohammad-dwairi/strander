import type { FC } from 'react'

import { Button, IconButton } from '@components/controls'
import type { PartSize } from '@records/workspace'
import { mostOf, type ProjectsProps } from './projects'

interface ProjectsActionProps extends Pick<ProjectsProps, 'isHome' | 'onCreate' | 'onShowAll'> {
  readonly size: PartSize
  /** How many projects there are. */
  readonly count: number
}

/** What stands beside the title where nothing of it is below the projects: the way to all of them, and to a new one. */
export const ProjectsAction: FC<ProjectsActionProps> = ({ size, isHome, count, onCreate, onShowAll }) => {
  if (size === 'large') {
    return null
  }
  return (
    <>
      {count > mostOf(size, isHome) && (
        <Button kind="quiet" aria-label={`All ${count} projects`} onPress={onShowAll}>{`All ${count}`}</Button>
      )}
      <IconButton icon="plus" label="New project" onPress={onCreate} />
    </>
  )
}
