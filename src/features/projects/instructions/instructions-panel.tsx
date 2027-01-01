import type { FC } from 'react'

import { Banner, Button, WritingField } from '@components/controls'
import { Panel } from '@components/panel'
import type { Project } from '@ipc/types/project'
import { isOpenToAi, useAiAccess } from '@records/ai-access'
import { type InstructionWritings, useInstructionWriting } from '@records/project'
import { errorWords } from '@records/words'
import styles from './instructions-panel.module.css'

/** The most characters, as the core has them: all of it goes to an AI app at its start, where there is little room. */
const MOST = 1000

const EXAMPLE = [
  'Write in simple English.',
  'Begin the title of a ticket with a verb.',
  'Leave a finished ticket in Review. I move it to Done.',
  'Put decisions in a document, and link the ticket to it.'
]

export interface InstructionsPanelProps {
  readonly project: Project
  readonly writings: InstructionWritings
  readonly onHide: () => void
}

/** What the person asks of every AI app in the project, which they write here and which saves itself. */
export const InstructionsPanel: FC<InstructionsPanelProps> = ({ project, writings, onHide }) => {
  const { id, details } = project
  const writing = useInstructionWriting(project, writings)
  const { data: access } = useAiAccess()
  const text = writing?.draft ?? details.instructions
  const change = (text: string) => writings.change(id, text)
  const isClosed = access !== undefined && !isOpenToAi(access, project.workspaceId, id)
  return (
    <Panel
      label="Instructions for AI"
      side="right"
      property="--width-instructions"
      hide={{ label: 'Hide instructions for AI', onPress: onHide }}
    >
      <div className={styles.content}>
        {writing?.error && <Banner onRetry={() => void writings.retry(id)}>{errorWords(writing.error)}</Banner>}
        <div className={styles.writing}>
          <WritingField
            label="Instructions for AI"
            placeholder="How should AI work in this project?"
            value={text}
            onChange={change}
            maxLength={MOST}
          />
        </div>
        {!text && (
          <section className={styles.example} aria-label="An example">
            <h3 className={styles.title}>For example</h3>
            <ul className={styles.lines}>
              {EXAMPLE.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <Button onPress={() => change(EXAMPLE.map((line) => `- ${line}`).join('\n'))}>
              Start with this example
            </Button>
          </section>
        )}
      </div>
      <footer className={styles.footer}>
        <p>
          {isClosed
            ? `AI apps don’t get this, because ${details.name} is closed to AI.`
            : `AI apps are told to follow this when they work in ${details.name}. Only you can change it.`}
        </p>
        {text && (
          <p>
            {text.length.toLocaleString('en')} of {MOST.toLocaleString('en')} characters
          </p>
        )}
      </footer>
    </Panel>
  )
}
