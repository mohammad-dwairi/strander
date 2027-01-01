import { type FC, useState } from 'react'
import { TextArea, TextField } from 'react-aria-components'
import { v7 as newId } from 'uuid'

import { Banner, Button } from '@components/controls'
import { LabelPicker, LabelPills } from '@components/labels'
import type { QuestionsOfProject } from '@ipc/types/questions-of-project'
import { type QuestionStart, useQuestionTask } from '@records/question'
import { errorWords } from '@records/words'
import { MOST_CONTEXT, MOST_QUESTION } from '../limits'
import styles from './ask-question.module.css'

export interface AskQuestionProps extends QuestionsOfProject {
  readonly draft: QuestionStart
  /** The labels that other questions have. */
  readonly known: readonly string[]
  /** Hears what is typed, and nothing once it is asked or given up. */
  readonly onDraft: (draft?: QuestionStart) => void
}

/** Asks a question at the top of the panel, so that what it is about stays in sight. */
export const AskQuestion: FC<AskQuestionProps> = ({ draft, known, onDraft, ...at }) => {
  const [id] = useState(() => newId())
  const task = useQuestionTask(at)
  const { question, context, labels } = draft
  const ask = () => {
    if (!question.trim() || task.isPending) {
      return
    }
    const details = {
      question: question.trim(),
      context: context.trim(),
      labels: [...labels],
      answers: [],
      waiting: []
    }
    task.mutate({ do: 'ask', id, details }, { onSuccess: () => onDraft() })
  }
  return (
    <form
      aria-label="Ask a question"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        ask()
      }}
    >
      <TextField
        aria-label="Your question"
        value={question}
        onChange={(question) => onDraft({ ...draft, question: question.replace(/\s*\n\s*/g, ' ') })}
        maxLength={MOST_QUESTION}
        autoFocus
      >
        <TextArea
          rows={2}
          placeholder="Your question"
          className={styles.input}
          // It is one line that wraps, so Return asks it.
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              ask()
            }
          }}
        />
      </TextField>
      <TextField
        aria-label="What one should know to answer it"
        value={context}
        onChange={(context) => onDraft({ ...draft, context })}
        maxLength={MOST_CONTEXT}
      >
        <TextArea rows={2} placeholder="What one should know to answer it, if anything" className={styles.input} />
      </TextField>
      <div className={styles.labels}>
        {labels.length > 0 && <LabelPills labels={labels} />}
        <LabelPicker
          trigger={
            <Button kind="quiet" icon="plus">
              Label
            </Button>
          }
          labels={labels}
          known={[...new Set([...known, ...labels])]}
          onChange={(labels) => onDraft({ ...draft, labels })}
        />
      </div>
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
      <div className={styles.buttons}>
        <Button onPress={() => onDraft()}>Cancel</Button>
        <Button kind="primary" type="submit" isDisabled={!question.trim()} isPending={task.isPending}>
          Ask
        </Button>
      </div>
    </form>
  )
}
