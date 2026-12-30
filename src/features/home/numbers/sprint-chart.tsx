import type { FC } from 'react'

import { PointedWords } from '@components/controls'
import type { RunningSprint } from '@ipc/types/running-sprint'
import { leftIn } from '@records/pulse'
import { leftWords } from '@records/tracker'
import { longDayOf, shortDayOf } from './day-words'
import styles from './numbers.module.css'

interface SprintChartProps {
  readonly sprint: RunningSprint
  readonly title: string
  /** The colour of its project. */
  readonly colour: string
  readonly today: string
}

/** How many tickets of a sprint are left on each of its days, beside a steady pace. */
export const SprintChart: FC<SprintChartProps> = ({ sprint, title, colour, today }) => {
  const { tickets, finished, days } = sprint
  const all = leftIn(sprint, today)
  const x = (at: number) => (100 * at) / (all.length - 1)
  const y = (left: number) => 100 - (100 * left) / tickets
  const done = all.filter(({ left }) => left !== undefined).length
  const line = (values: readonly (number | undefined)[]) =>
    `M${values.flatMap((value, at) => (value === undefined ? [] : `${x(at)} ${y(value)}`)).join('L')}`
  const left = tickets - finished.length
  return (
    <section aria-label={title} className={styles.sprint} style={{ color: colour }}>
      <p className={styles.about}>
        <b>{title}</b>
        <span>
          {left} of {tickets} left
        </span>
      </p>
      <PointedWords className={styles.lines}>
        <div role="img" aria-label={`${left} of ${tickets} tickets left, ${leftWords(days, today).toLowerCase()}`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path data-of="pace" vectorEffect="non-scaling-stroke" d={line(all.map(({ steady }) => steady))} />
            <path data-of="ground" d={`${line(all.map(({ left }) => left))}L${x(done - 1)} 100L0 100Z`} />
            <path data-of="left" vectorEffect="non-scaling-stroke" d={line(all.map(({ left }) => left))} />
          </svg>
          {all.map(({ day, left, steady }, at) => (
            <i
              key={day}
              data-says={`${longDayOf(day)}: ${left === undefined ? '' : `${left} left, `}${steady} at a steady pace`}
              style={{ left: `${x(at)}%`, width: `${100 / (all.length - 1)}%` }}
            />
          ))}
        </div>
      </PointedWords>
      <p aria-hidden className={styles.dates}>
        <span>{shortDayOf(days.first)}</span>
        <span>{shortDayOf(days.last)}</span>
      </p>
    </section>
  )
}
