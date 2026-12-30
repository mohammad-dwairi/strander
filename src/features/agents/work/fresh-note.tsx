import type { FC } from 'react'

import styles from '../card/agents.module.css'
import type { FreshPart } from './agent-work'

/** Which app has just changed what is under it. The time stands in its title. */
export const FreshNote: FC<Omit<FreshPart, 'letters'>> = ({ words, title }) => (
  <span title={title} className={styles.note}>
    {words}
  </span>
)
