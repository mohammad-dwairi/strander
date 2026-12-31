import type { FC } from 'react'

import { Button, Hint } from '@components/controls'
import type { Sprint } from '@ipc/types/sprint'
import { leftWords, pointsOf, Progress, type Work } from '@records/tracker'
import { count } from '@records/words'
import styles from './tracker-page.module.css'

interface SprintBarProps {
  readonly sprint: Sprint
  readonly work: Work
  readonly today: string
  readonly onFinish: () => void
}

/** The sprint that runs, over its board: what it is for, how much is left of it, and how far it is. */
export const SprintBar: FC<SprintBarProps> = ({ sprint: { id, number, details }, work, today, onFinish }) => {
  const mine = work.work.filter(({ sprintId }) => sprintId === id)
  const done = mine.filter(work.isDone)
  // Without points it is the items that say how far it is.
  const all = pointsOf(mine)
  const [part, whole, words] = all
    ? [pointsOf(done), all, count(all, 'point')]
    : [done.length, mine.length, count(mine.length)]
  return (
    <section aria-label={`Sprint ${number}`} className={styles.sprint}>
      <h2 className={styles.sprintName}>Sprint {number}</h2>
      <Hint text={details.goal} className={`selectable ${styles.goal}`}>
        {details.goal}
      </Hint>
      <Progress part={part} whole={whole} />
      <span>
        {part} of {words}
      </span>
      {details.days && <span className={styles.left}>{leftWords(details.days, today)}</span>}
      <Button kind="quiet" onPress={onFinish}>
        Finish sprint
      </Button>
    </section>
  )
}
