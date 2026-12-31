import type { FC } from 'react'

import { Dialog } from '@components/controls'
import { useSprintTask } from '@records/tracker'
import { errorWords } from '@records/words'
import type { SprintDialogProps } from '../dialog-props'

/** Asks before a sprint that never ran goes. */
export const DeleteSprint: FC<Omit<SprintDialogProps, 'today'>> = ({ at, sprint, onDone, onClose }) => {
  const task = useSprintTask(at)
  return (
    <Dialog
      title={`Delete Sprint ${sprint.number}?`}
      action="Delete sprint"
      kind="danger"
      isPending={task.isPending}
      problem={errorWords(task.error)}
      onSubmit={() => task.mutate({ id: sprint.id, do: 'delete', revision: sprint.revision }, { onSuccess: onDone })}
      onClose={onClose}
    >
      <p>The sprint is deleted. Its items go back to the backlog. This can’t be undone.</p>
    </Dialog>
  )
}
