import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { PhasesProps } from './phases'
import styles from './phases.module.css'
import { dayOfClock, dayWords, monthsIn, type Progress, spanOf, stateOf } from './read-phases'

export const Drawn: FC<
  PhasesProps & {
    readonly progress: ReadonlyMap<string, Progress>
    readonly onOpen?: (href: string) => void
  }
> = ({ phases, progress, onOpen }) => {
  // eslint-disable-next-line @eslint-react/purity -- what is late follows from the day on which it is drawn
  const today = dayOfClock(new Date())
  const { first, end } = spanOf(phases)
  const at = (day: number) => `${(100 * (day - first)) / (end - first)}%`
  const isNow = today >= first && today < end
  // The word "Today" stands above the line of today, and no month is written into it.
  const isFree = (day: number) => {
    const beside = (day - today) / (end - first)
    return !isNow || beside < -0.15 || beside > 0.07
  }
  const drawn = phases.map((phase) => {
    const work = phase.href ? progress.get(phase.href) : undefined
    return { ...phase, work, ...stateOf(phase, today, work) }
  })
  const words = drawn.map(
    ({ name, from, to, state, says }) =>
      `${name}: ${dayWords(from)} to ${dayWords(to)}${state === 'none' ? '' : `, ${says}`}`
  )
  return (
    <figure data-look="phases" data-words={words.join('\n')} className={styles.phases}>
      <div aria-hidden className={styles.axis}>
        {monthsIn(first, end)
          .filter(({ day }) => isFree(day))
          .map(({ day, name }) => (
            <span key={day} style={{ left: at(day) }}>
              {name}
            </span>
          ))}
        {isNow && <b style={{ left: at(today) }}>Today</b>}
      </div>
      {drawn.map(({ name, from, to, href, work, state, says }, row) => (
        <div key={row} data-state={state} className={styles.phase}>
          <div>
            <div className={styles.name}>{name}</div>
            <div className={styles.says}>
              <b>
                {state === 'done' && <Icon name="check" />}
                {state === 'late' && <Icon name="warning" />}
                {says}
              </b>
              {work && (
                <span>
                  <button type="button" onClick={() => onOpen?.(href!)}>
                    {work.name}
                  </button>
                  {work.count > 1 && ` · ${work.done} of ${work.count} done`}
                </span>
              )}
            </div>
          </div>
          <div className={styles.track}>
            {isNow && <i className={styles.today} style={{ left: at(today) }} />}
            <div
              className={styles.span}
              style={{
                left: at(from),
                width: `${(100 * (to + 1 - from)) / (end - first)}%`
              }}
            >
              {work && work.count > 0 && <i style={{ width: `${(100 * work.done) / work.count}%` }} />}
            </div>
          </div>
        </div>
      ))}
    </figure>
  )
}
