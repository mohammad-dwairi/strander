import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Decision } from '@ipc/types/decision'
import { sentenceMoment } from '@records/words'
import styles from './question-page.module.css'

export interface DecidedBeforeProps {
  /** The last one first. */
  readonly earlier: readonly Decision[]
  readonly now: Date
}

/** What was decided before the question was opened again. */
export const DecidedBefore: FC<DecidedBeforeProps> = ({ earlier, now }) =>
  earlier.length > 0 && (
    <section>
      <h2 className={styles.heading}>Decided before</h2>
      <ul className={styles.before}>
        {earlier.map(({ says, at }) => (
          <li key={at}>
            <Icon name="clock" />
            <span className={styles.words}>
              <span className={`selectable ${styles.answer}`}>{says.answer}</span>
              {says.why && <span className="selectable">{says.why}</span>}
              <span className={styles.note}>You decided it {sentenceMoment(at, now)}, and reopened it.</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
