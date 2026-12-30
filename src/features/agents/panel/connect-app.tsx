import { type FC, useState } from 'react'

import { Banner } from '@components/controls'
import type { AgentsState } from '@ipc/types/agents-state'
import { type clients, commandFor, useTurnAccess } from '@records/agent'
import { errorWords } from '@records/words'
import { StateDot } from '../card'
import { CopyBox } from './copy-box'
import styles from './panel.module.css'
import { Step } from './step'

interface ConnectAppProps {
  readonly client: (typeof clients)[number]
  readonly state: AgentsState
}

/** The three steps that connect an app. The last one is the question of Strander, which only the person answers. */
export const ConnectApp: FC<ConnectAppProps> = ({ client: { id, name }, state }) => {
  const turn = useTurnAccess()
  const [isTaken, setTaken] = useState(false)
  const isOther = id === 'other'
  const take = () => {
    setTaken(true)
    if (!state.isOn) {
      turn.mutate(true)
    }
  }
  return (
    <>
      <ol className={styles.steps}>
        <Step number={1} title={`Add Strander to ${isOther ? 'the app' : name}`}>
          <CopyBox label="Copy command" isCode text={commandFor(id, state.helper)} onCopied={take} />
          <p className={styles.small}>
            {isOther ? 'Give the app this command as a local MCP server.' : 'Run this once in a terminal.'}
            {!state.isOn && ' Copying it also lets AI apps on this Mac connect.'}
          </p>
          {turn.error && <Banner>{errorWords(turn.error)}</Banner>}
        </Step>
        <Step number={2} title="Start a new session, and ask">
          <CopyBox label="Copy question" text="What is in my Strander?" />
        </Step>
        <Step number={3} title="Allow it when it asks here" />
      </ol>
      {isTaken && state.isOn && (
        <p role="status" className={styles.waiting}>
          <StateDot state="working" />
          Waiting for {isOther ? 'the app' : name}
        </p>
      )}
    </>
  )
}
