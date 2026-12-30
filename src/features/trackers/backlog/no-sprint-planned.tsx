import type { FC } from 'react'

import { Button } from '@components/controls'
import styles from './backlog-view.module.css'

/** What stands above the backlog while no sprint is planned and none runs. */
export const NoSprintPlanned: FC<{ readonly onPlan: () => void }> = ({ onPlan }) => (
  <section aria-label="Sprints" className={`${styles.section} ${styles.unplanned}`}>
    <header className={styles.header}>
      <h2 className={styles.none}>No sprint planned</h2>
      <Button onPress={onPlan}>Plan a sprint</Button>
    </header>
    <p className={styles.empty}>A sprint is a few weeks with a goal. Plan one, then drag into it what fits.</p>
  </section>
)
