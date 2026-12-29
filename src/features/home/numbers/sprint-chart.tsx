import type { FC } from 'react'

import { Chart } from '@components/chart'
import type { RunningSprint } from '@ipc/types/running-sprint'
import { leftIn } from '@records/pulse'
import { count, leftWords } from '@records/tracker'
import { shortDayOf } from './day-words'
import styles from './numbers.module.css'

interface SprintChartProps {
  readonly sprint: RunningSprint
  /** The name of its project, once that is read. */
  readonly project?: string
  readonly today: string
}

/** How many tickets of a sprint are left on each of its days, beside a steady pace. */
export const SprintChart: FC<SprintChartProps> = ({ sprint, project, today }) => {
  const days = leftIn(sprint, today)
  const title = `Sprint ${sprint.number}${project ? ` of ${project}` : ''}`
  const series = [
    { name: 'Left', unit: '', values: days.map(({ left }) => left) },
    { name: 'Steady pace', unit: '', values: days.map(({ steady }) => steady) }
  ]
  return (
    <section aria-label={title} className={styles.part}>
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.card}>
        <p className={styles.about}>
          {sprint.finished.length} of {count(sprint.tickets, 'ticket')} done · {leftWords(sprint.days, today)}
        </p>
        <Chart
          kind="line"
          data={{
            names: days.map(({ day }) => shortDayOf(day)),
            series,
            written: days.map(({ left, steady }) => [String(left ?? ''), String(steady)])
          }}
        />
      </div>
    </section>
  )
}
