import type { FC } from 'react'

import { count } from '@records/tracker'
import styles from './numbers.module.css'
import type { Week } from './weeks-of-work'

interface WeekColumnsProps {
  readonly weeks: readonly Week[]
  /** Whether each says how many they were, and when it was. */
  readonly isNamed: boolean
}

/** One week of so many has its name below it, counted from the last. */
const EVERY = 3

/** How many tickets were finished in each week, by the person and by AI apps. */
export const WeekColumns: FC<WeekColumnsProps> = ({ weeks, isNamed }) => {
  const most = Math.max(1, ...weeks.map(({ person, apps }) => person + apps))
  const sum = (of: 'person' | 'apps') => weeks.reduce((sum, week) => sum + week[of], 0)
  const [person, apps] = [sum('person'), sum('apps')]
  return (
    <div
      role="img"
      aria-label={`${count(person + apps, 'ticket')} finished in ${weeks.length} weeks, ${person} by you and ${apps} by AI apps`}
      data-bare={!isNamed || undefined}
      className={styles.columns}
    >
      {weeks.map((week, at) => (
        <div
          key={week.name}
          title={`Week of ${week.name}: ${week.person} by you, ${week.apps} by AI apps`}
          className={styles.column}
        >
          {isNamed && <b>{week.person + week.apps || ''}</b>}
          {week.apps > 0 && <i data-of="apps" style={{ flexGrow: week.apps / most }} />}
          {week.person > 0 && <i data-of="person" style={{ flexGrow: week.person / most }} />}
          {isNamed && <span>{(weeks.length - 1 - at) % EVERY === 0 && week.name}</span>}
        </div>
      ))}
    </div>
  )
}
