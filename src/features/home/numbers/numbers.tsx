import type { FC } from 'react'

import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import { ActivityTiles } from './activity-tiles'
import { FinishedChart } from './finished-chart'
import styles from './numbers.module.css'
import { SprintChart } from './sprint-chart'

interface NumbersProps {
  readonly pulse: Pulse
  readonly projects?: readonly Project[]
  readonly today: string
  /** The day whose activity is on screen. */
  readonly day?: string
  readonly onDay: (day?: string) => void
  /** The parts of the page that the person hid. */
  readonly hidden: ReadonlySet<string>
}

/** The most sprints that are drawn, so that the page of a large workspace stays short. */
const MOST_SPRINTS = 3

/** How the work goes, in tiles and charts. One that has nothing to say is not drawn. */
export const Numbers: FC<NumbersProps> = ({ pulse, projects, today, day, onDay, hidden }) => {
  const sprints = hidden.has('sprints')
    ? []
    : pulse.sprints.filter(({ tickets, days }) => tickets > 0 && days.first < days.last && days.first <= today)
  return (
    <div className={styles.numbers}>
      {!hidden.has('activity') && <ActivityTiles days={pulse.days} today={today} chosen={day} onChoose={onDay} />}
      {!hidden.has('finished') && <FinishedChart days={pulse.days} today={today} />}
      {sprints.slice(0, MOST_SPRINTS).map((sprint) => (
        <SprintChart
          key={sprint.trackerId}
          sprint={sprint}
          project={projects?.find(({ id }) => id === sprint.projectId)?.details.name}
          today={today}
        />
      ))}
    </div>
  )
}
