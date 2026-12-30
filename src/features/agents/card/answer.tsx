import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Answered } from '@ipc/types/answered'
import styles from './agents.module.css'

/** What the person answered, with the question that it is to. */
export const Answer: FC<Answered> = ({ question, answer }) => (
  <>
    <p className={styles.summary}>{question}</p>
    <p className={styles.answer}>
      <Icon name="check" />
      <span>{answer}</span>
    </p>
  </>
)
