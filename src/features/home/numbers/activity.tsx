import type { FC } from 'react'

import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import type { Workspace } from '@ipc/types/workspace'
import { totalOf } from '@records/pulse'
import type { PartSize } from '@records/workspace'
import cards from '../cards/cards.module.css'
import { changesWords } from './changes-words'
import { DayTiles, type DayTilesProps } from './day-tiles'
import styles from './numbers.module.css'
import { WhereBars } from './where-bars'
import { WhoDidIt } from './who-did-it'

interface ActivityProps extends Pick<DayTilesProps, 'today' | 'chosen' | 'onChoose'> {
  readonly size: PartSize
  readonly pulse: Pulse
  readonly workspace: Workspace
  readonly projects: readonly Project[]
}

const steps = [0, 1, 2, 3, 4]

/** How much was done on each day, and with more room by whom and where. */
export const Activity: FC<ActivityProps> = ({ size, pulse: { days, places }, workspace, projects, ...tiles }) => {
  const total = totalOf(days.map(({ changes }) => changes))
  const words = `${changesWords(total)} in 13 weeks`
  if (size === 'small') {
    return (
      <div data-size={size} className={`${cards.card} ${styles.small}`}>
        <p className={cards.about}>{words}</p>
        <DayTiles {...tiles} days={days} isNamed={false} />
      </div>
    )
  }
  if (size === 'medium') {
    return (
      <div data-size={size} className={`${cards.card} ${styles.beside}`}>
        <DayTiles {...tiles} days={days} isNamed />
        <WhoDidIt total={total} />
      </div>
    )
  }
  return (
    <div data-size={size} className={`${cards.card} ${styles.beside}`}>
      <div>
        <p className={cards.about}>{words}</p>
        <DayTiles {...tiles} days={days} isNamed />
        <p aria-hidden className={styles.key}>
          Less
          {steps.map((step) => (
            <i key={step} data-step={step} />
          ))}
          More
        </p>
      </div>
      <div className={styles.told}>
        <p className={cards.about}>Who did it</p>
        <WhoDidIt total={total} />
        <p className={cards.about}>Where</p>
        <WhereBars places={places} workspace={workspace} projects={projects} />
      </div>
    </div>
  )
}
