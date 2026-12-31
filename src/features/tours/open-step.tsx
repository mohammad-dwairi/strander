import type { FC } from 'react'

import { Icon } from '@components/controls'
import { Markdown } from '@components/markdown'
import type { TourStep } from '@ipc/types/tour-step'
import { Dot } from './dot'
import styles from './steps.module.css'
import { StillRight } from './still-right'
import type { FoundStop } from './use-stops'

export interface OpenStepProps {
  readonly number: number
  readonly step: Pick<TourStep, 'title' | 'text'>
  /** Nothing for the full picture. */
  readonly stop?: FoundStop
  readonly note?: string
  readonly onStillRight: (changed: Partial<TourStep>) => void
}

/** The step that the person is at, with what it says. */
export const OpenStep: FC<OpenStepProps> = ({ number, step, stop, note, onStillRight }) => {
  const now = stop?.state === 'there' ? stop.found?.now : undefined
  return (
    <div className={styles.open}>
      <h2 className={styles.head}>
        <Dot step={number} state="now" isNoted={note !== undefined} />
        <span>{step.title}</span>
      </h2>
      <div className={styles.text}>
        {note && (
          <div role="status" className={styles.note}>
            <Icon name="warning" />
            <span>{note}</span>
          </div>
        )}
        {step.text && <Markdown text={step.text} level={3} />}
        {note && stop?.state === 'there' && now && (
          <StillRight codebase={stop.codebase} path={stop.path} now={now} onStillRight={onStillRight} />
        )}
      </div>
    </div>
  )
}
