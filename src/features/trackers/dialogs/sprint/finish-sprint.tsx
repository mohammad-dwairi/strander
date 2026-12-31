import { type FC, useState } from 'react'
import { Label, Radio, RadioGroup } from 'react-aria-components'

import { Dialog } from '@components/controls'
import { count, pointsOf, Progress, useSprintTask, type Work } from '@records/tracker'
import { errorWords } from '@records/words'
import type { SprintDialogProps } from '../dialog-props'
import styles from '../tracker-dialogs.module.css'

const TO_BACKLOG = 'backlog'

/** Says how a sprint went, and asks where the rest of it goes. */
export const FinishSprint: FC<Omit<SprintDialogProps, 'today'> & { readonly work: Work }> = ({
  at,
  sprint,
  work,
  onDone,
  onClose
}) => {
  const next = work.planned[0]
  const [to, setTo] = useState(next?.id ?? TO_BACKLOG)
  const task = useSprintTask(at)
  const mine = work.work.filter(({ sprintId }) => sprintId === sprint.id)
  const done = mine.filter(work.isDone)
  const points = pointsOf(mine)
  const left = mine.length - done.length
  return (
    <Dialog
      title={`Finish Sprint ${sprint.number}?`}
      action="Finish sprint"
      isPending={task.isPending}
      problem={errorWords(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id: sprint.id,
            do: 'finish',
            nextId: to === TO_BACKLOG ? null : to
          },
          { onSuccess: onDone }
        )
      }
      onClose={onClose}
    >
      <p>
        {done.length} of {count(mine.length)} {done.length === 1 ? 'is' : 'are'} done, for {pointsOf(done)} of{' '}
        {count(points, 'point')}.
      </p>
      <Progress part={points ? pointsOf(done) : done.length} whole={points || mine.length} />
      {left > 0 && (
        <RadioGroup value={to} onChange={setTo} className={styles.group}>
          <Label className={styles.label}>
            {left === 1 ? 'Where should the other one go?' : `Where should the other ${left} go?`}
          </Label>
          {next && (
            <Radio value={next.id} className={styles.choice}>
              To Sprint {next.number}
            </Radio>
          )}
          <Radio value={TO_BACKLOG} className={styles.choice}>
            Back to the backlog
          </Radio>
        </RadioGroup>
      )}
    </Dialog>
  )
}
