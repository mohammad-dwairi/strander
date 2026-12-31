import type { FC } from 'react'

import { afterFocusReturns, Button, Menu, MenuItem } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useToursOfPullRequest } from '@records/item'

export interface ToursOfPullProps {
  readonly codebase: CodebaseOfProject
  readonly number: number
  readonly onOpen: (id: string) => void
}

/** Opens the tour that leads through a pull request, or one of several. Nothing is there without one. */
export const ToursOfPull: FC<ToursOfPullProps> = ({ codebase, number, onOpen }) => {
  const { data: tours = [] } = useToursOfPullRequest(codebase, number)
  if (tours.length === 0) {
    return null
  }
  if (tours.length === 1) {
    return (
      <Button icon="tour" onPress={() => onOpen(tours[0].id)}>
        Take the tour
      </Button>
    )
  }
  return (
    <Menu label="Tours" trigger={<Button icon="tour">Take a tour</Button>}>
      {tours.map(({ id, title }) => (
        <MenuItem key={id} name={title} onAction={() => afterFocusReturns(() => onOpen(id))} />
      ))}
    </Menu>
  )
}
