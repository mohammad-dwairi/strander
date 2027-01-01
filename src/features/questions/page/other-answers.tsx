import type { FC } from 'react'

import type { PossibleAnswer } from '@ipc/types/possible-answer'
import styles from './question-page.module.css'

export interface OtherAnswersProps {
  readonly answers: readonly PossibleAnswer[]
}

/** What else could have been decided. */
export const OtherAnswers: FC<OtherAnswersProps> = ({ answers }) =>
  answers.length > 0 && (
    <section>
      <h2 className={styles.heading}>The other answers</h2>
      <ul className={styles.others}>
        {answers.map(({ answer, means }) => (
          <li key={answer}>
            <span className={`selectable ${styles.other}`}>{answer}</span>
            {means && <span className={`selectable ${styles.note}`}>{means}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
