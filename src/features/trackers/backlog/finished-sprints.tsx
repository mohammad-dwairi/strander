import { type FC, useState } from 'react'

import { Button, Hint } from '@components/controls'
import type { Sprint } from '@ipc/types/sprint'
import { daysWords, resultWords } from '@records/tracker'
import styles from './backlog-view.module.css'

interface FinishedSprintsProps {
  /** The last one first. */
  readonly sprints: readonly Sprint[]
  readonly today: string
}

/** How many are shown until the person asks for all. */
const FEW = 5

/** The sprints that are over: when they were, what they were for and what came of them. */
export const FinishedSprints: FC<FinishedSprintsProps> = ({ sprints, today }) => {
  const [isAll, setAll] = useState(false)
  return (
    <section aria-label="Finished sprints" className={styles.past}>
      <h2 className={styles.pastName}>Finished sprints</h2>
      <ul className={styles.rows}>
        {sprints.slice(0, isAll ? undefined : FEW).map(({ id, number, details, result }) => (
          <li key={id} className={styles.finished}>
            <span className={styles.pastSprint}>Sprint {number}</span>
            <span className={styles.days}>{details.days && daysWords(details.days, today)}</span>
            <Hint text={details.goal} className={`selectable ${styles.goal}`}>
              {details.goal}
            </Hint>
            {result && <span className={styles.result}>{resultWords(result)}</span>}
          </li>
        ))}
      </ul>
      {sprints.length > FEW && !isAll && (
        <Button kind="quiet" onPress={() => setAll(true)}>
          {`Show all ${sprints.length}`}
        </Button>
      )}
    </section>
  )
}
