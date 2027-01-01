import type { FC } from 'react'

import type { Decision as Decided } from '@ipc/types/decision'
import { sentenceMoment } from '@records/words'
import styles from './question-page.module.css'

export interface DecisionProps {
  readonly decision: Decided
  readonly now: Date
}

/** What the person decided, and why. */
export const Decision: FC<DecisionProps> = ({ decision: { says, at }, now }) => (
  <section aria-label="Decision" className={styles.decision}>
    <p className={`selectable ${styles.decided}`}>{says.answer}</p>
    {says.why && <p className={`selectable ${styles.why}`}>{says.why}</p>}
    <p className={styles.note}>You decided it {sentenceMoment(at, now)}.</p>
  </section>
)
