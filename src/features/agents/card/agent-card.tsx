import type { FC } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { IconButton } from '@components/controls'
import type { Agent } from '@ipc/types/agent'
import type { WorkPlace } from '@ipc/types/work-place'
import { PlaceIcon, titleOf } from '@records/activity'
import { stateOf, stateWords, useDismiss } from '@records/agent'
import { AppMark } from '../mark'
import styles from './agents.module.css'
import { Answer } from './answer'
import { Ask } from './ask'

export interface AgentCardProps {
  readonly agent: Agent
  readonly workspaceId: string
  readonly now: Date
  readonly onOpen: (place: WorkPlace) => void
}

/** An app that uses Strander: what it does, what it worked on last and what it wants to know. */
export const AgentCard: FC<AgentCardProps> = ({ agent, workspaceId, now, onOpen }) => {
  const { app, about, status, summary, answered } = agent
  const state = stateOf(agent, now)
  const dismiss = useDismiss()
  return (
    <section aria-label={app} data-state={state} className={styles.card}>
      <header className={styles.head}>
        <AppMark app={app} />
        <span className={styles.names}>
          <span className={styles.app}>{app}</span>
          <span role="status" className={styles.state}>
            {stateWords(agent, now)}
          </span>
        </span>
        {(state === 'finished' || state === 'quiet') && (
          <IconButton icon="close" label={`Hide ${app}`} onPress={() => dismiss.mutate(agent.id)} />
        )}
      </header>
      {status.is === 'asking' && <p className={styles.question}>{status.question.text}</p>}
      {answered && <Answer {...answered} />}
      {summary && !answered && status.is !== 'asking' && <p className={styles.summary}>{summary}</p>}
      {state === 'quiet' && <p>It did not say that it finished.</p>}
      {about && !answered && state !== 'finished' && (
        <RowButton
          className={styles.about}
          // What is in another workspace is opened from there.
          isDisabled={about.workspaceId !== workspaceId}
          onPress={() => onOpen(about)}
        >
          <PlaceIcon place={about.place} />
          <span className={styles.place}>{titleOf(about.place)}</span>
        </RowButton>
      )}
      {status.is === 'asking' && <Ask key={status.question.id} question={status.question} />}
    </section>
  )
}
