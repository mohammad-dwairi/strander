import type { FC } from 'react'

import styles from '../card/agents.module.css'
import type { FreshPart } from './agent-work'

interface FreshNoteProps {
  readonly part?: Pick<FreshPart, 'who'>
}

/** Who has just written in a part, beside its heading. */
export const FreshNote: FC<FreshNoteProps> = ({ part }) => part && <span className={styles.note}>{part.who}</span>
