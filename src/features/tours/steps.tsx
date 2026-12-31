import { type FC, useLayoutEffect, useRef } from 'react'

import { Button, Icon } from '@components/controls'
import type { Tour } from '@ipc/types/tour'
import type { TourStep } from '@ipc/types/tour-step'
import { Dot } from './dot'
import { sizeWords } from './files-of-tour'
import { OpenStep } from './open-step'
import styles from './steps.module.css'
import type { FoundStop } from './use-stops'

export interface StepsProps {
  readonly title: string
  readonly tour: Tour
  /** The number of the open step, and 0 for the full picture. */
  readonly at: number
  readonly stops: readonly FoundStop[]
  /** What there is to know of each step whose code is not what it was. */
  readonly notes: readonly (string | undefined)[]
  readonly onGo: (step: number) => void
  readonly onStillRight: (changed: Partial<TourStep>) => void
}

/** The steps of a tour on a strand, with the open one among them, and what leads from one to the next. */
export const Steps: FC<StepsProps> = ({ title, tour, at, stops, notes, onGo, onStillRight }) => {
  const list = useRef<HTMLOListElement>(null)
  // A long one is read from its start.
  useLayoutEffect(() => {
    list.current!.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' })
  }, [at])
  const { steps } = tour
  const noted = notes.filter(Boolean).length
  const all = [{ title: 'The full picture', text: tour.text }, ...steps]
  const isLast = at === steps.length
  return (
    <section aria-label="Steps" className={styles.steps}>
      <div className={styles.scroll}>
        <header className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.about}>
            {sizeWords(tour)}
            {noted > 0 && (
              <span className={styles.noted}>
                <Icon name="warning" />
                {`${noted} to look at`}
              </span>
            )}
          </p>
        </header>
        <ol ref={list} className={styles.list}>
          {all.map((step, number) => (
            <li
              key={number}
              aria-current={number === at ? 'step' : undefined}
              data-was={number < at || undefined}
              className={styles.step}
            >
              {number === at ? (
                <OpenStep
                  key={number}
                  number={number}
                  step={step}
                  stop={stops[number - 1]}
                  note={notes[number - 1]}
                  onStillRight={onStillRight}
                />
              ) : (
                <button type="button" className={styles.closed} onClick={() => onGo(number)}>
                  <Dot
                    step={number}
                    state={number < at ? 'was' : undefined}
                    isNoted={notes[number - 1] !== undefined}
                  />
                  <span className={styles.name}>{step.title}</span>
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>
      <footer className={styles.footer}>
        <Button isDisabled={at === 0} onPress={() => onGo(at - 1)}>
          Previous
        </Button>
        <span role="status" className={styles.where}>
          {at === 0 ? sizeWords(tour) : `Step ${at} of ${steps.length}`}
        </span>
        <Button kind="primary" onPress={() => onGo(isLast ? 0 : at + 1)}>
          {isLast ? 'Start again' : 'Next'}
        </Button>
      </footer>
    </section>
  )
}
