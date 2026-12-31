import type { FC } from 'react'

import { Hint, IconButton } from '@components/controls'
import styles from './dots.module.css'

export interface DotsProps {
  /** What each step is called, the opening first. */
  readonly titles: readonly string[]
  readonly at: number
  /** What there is to know of a step whose code is not what it was. */
  readonly notes: readonly (string | undefined)[]
  readonly onGo: (step: number) => void
  /** Puts a new step behind this one. Nothing for a tour that is read, or has as many as it can. */
  readonly onAdd?: () => void
}

/** The steps of a tour as dots on a strand, and the ways to the one before and the next. */
export const Dots: FC<DotsProps> = ({ titles, at, notes, onGo, onAdd }) => (
  <nav aria-label="Steps" className={styles.steps}>
    <IconButton
      icon="chevron-left"
      label="Previous"
      keysOf="previousStep"
      preventFocusOnPress
      isDisabled={at === 0}
      onPress={() => onGo(at - 1)}
    />
    <ol className={styles.dots}>
      {titles.map((title, step) => (
        <li key={step} data-was={step < at || undefined} className={styles.place}>
          <Hint text={title} saysMore className={styles.hint}>
            <button
              type="button"
              aria-label={notes[step] ? `${title}. ${notes[step]}` : title}
              aria-current={step === at ? 'step' : undefined}
              data-noted={notes[step] !== undefined || undefined}
              className={styles.dot}
              onClick={() => onGo(step)}
            />
          </Hint>
        </li>
      ))}
    </ol>
    {onAdd && (
      <span className={styles.add}>
        <IconButton icon="plus" label="Add a step" onPress={onAdd} />
      </span>
    )}
    <span className={styles.next}>
      <IconButton
        icon="chevron-right"
        label="Next"
        keysOf="nextStep"
        preventFocusOnPress
        isDisabled={at === titles.length - 1}
        onPress={() => onGo(at + 1)}
      />
    </span>
  </nav>
)
