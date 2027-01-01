import type { FC } from 'react'

import type { Agent } from '@ipc/types/agent'
import type { State } from '@records/agent'
import styles from './agents.module.css'

interface SaidProps {
  readonly agent: Agent
  readonly state: State
}

/** What an app says that it does, when nothing more urgent is on its card, and that it went silent. */
export const Said: FC<SaidProps> = ({ agent: { summary, answered, status }, state }) => (
  <>
    {summary && !answered && status.is !== 'asking' && <p className={styles.summary}>{summary}</p>}
    {state === 'quiet' && <p>It did not say that it finished.</p>}
  </>
)
