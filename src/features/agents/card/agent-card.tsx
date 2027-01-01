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
import { Said } from './said'
import { useClosedPlace } from './use-closed-place'

export interface AgentCardProps {
  readonly agent: Agent
  readonly workspaceId: string
  readonly now: Date
  readonly onOpen: (place: WorkPlace) => void
}

/** An app that uses Strander: what it does, what it worked on last and what it wants to know. */
export const AgentCard: FC<AgentCardProps> = ({ agent, workspaceId, now, onOpen }) => {
  const { app, about, status, answered } = agent
  const state = stateOf(agent, now)
  const dismiss = useDismiss()
  const closed = useClosedPlace(about)
  const isKeptOut = closed !== undefined && (state === 'working' || state === 'quiet')
  return (
    <section aria-label={app} data-state={isKeptOut ? 'quiet' : state} className={styles.card}>
      <header className={styles.head}>
        <AppMark app={app} />
        <span className={styles.names}>
          <span className={styles.app}>{app}</span>
          <span role="status" className={styles.state}>
            {isKeptOut ? `Can’t use ${closed}` : stateWords(agent, now)}
          </span>
        </span>
        {(state === 'finished' || state === 'quiet') && (
          <IconButton icon="close" label={`Hide ${app}`} onPress={() => dismiss.mutate(agent.id)} />
        )}
      </header>
      {status.is === 'asking' && <p className={styles.question}>{status.question.text}</p>}
      {answered && <Answer {...answered} />}
      {isKeptOut ? (
        <p>You closed it to AI. What {app} changed stays, and you can undo it in Activity.</p>
      ) : (
        <Said agent={agent} state={state} />
      )}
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
