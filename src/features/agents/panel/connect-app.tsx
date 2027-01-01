import { type FC, useState } from 'react'

import { Banner } from '@components/controls'
import type { AgentsState } from '@ipc/types/agents-state'
import type { KnownApp } from '@ipc/types/known-app'
import { type clients, useTurnAccess } from '@records/agent'
import { errorWords } from '@records/words'
import { StateDot } from '../card'
import { AddAsExtension } from './add-as-extension'
import { AddByHand } from './add-by-hand'
import { AddInTerminal } from './add-in-terminal'
import { CopyBox } from './copy-box'
import styles from './panel.module.css'
import { Step } from './step'

export interface AddingProps {
  /** The apps that said that they have Strander. */
  readonly added: readonly KnownApp[]
  /** Runs the command that adds Strander to an app, in a terminal. */
  readonly onAdd: (app: KnownApp, name: string) => void
}

interface ConnectAppProps extends AddingProps {
  readonly client: (typeof clients)[number]
  readonly state: AgentsState
}

/** The three steps that connect an app. The last one is the question of Strander, which only the person answers. */
export const ConnectApp: FC<ConnectAppProps> = ({ client: { id, name }, state, added, onAdd }) => {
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
        {id === 'other' ? (
          <AddByHand command={state.commands.other} isOn={state.isOn} onTaken={take} />
        ) : id === 'claude-desktop' ? (
          <AddAsExtension name={name} isOn={state.isOn} onTaken={take} />
        ) : (
          <AddInTerminal
            name={name}
            command={state.commands[id]}
            isOn={state.isOn}
            isAdded={added.includes(id)}
            onAdd={() => {
              take()
              onAdd(id, name)
            }}
            onTaken={take}
          />
        )}
        <Step number={2} title="Start a new session, and ask">
          <CopyBox label="Copy question" text="What is in my Strander?" />
          {id !== 'claude-desktop' && (
            <p className={styles.small}>
              Any folder works. We recommend one for the agents of each project, wherever you like, with the scripts,
              tools and context they need. Documents, tickets and decisions still belong in Strander.
            </p>
          )}
        </Step>
        <Step number={3} title="Allow it when it asks here" />
      </ol>
      {turn.error && <Banner>{errorWords(turn.error)}</Banner>}
      {isTaken && state.isOn && (
        <p role="status" className={styles.waiting}>
          <StateDot state="working" />
          Waiting for {isOther ? 'the app' : name}
        </p>
      )}
    </>
  )
}
