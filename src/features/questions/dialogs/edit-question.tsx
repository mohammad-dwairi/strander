import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Button, Dialog, IconButton, TextArea, TextField } from '@components/controls'
import type { ProjectQuestion } from '@ipc/types/project-question'
import type { QuestionsOfProject } from '@ipc/types/questions-of-project'
import { useQuestionTask } from '@records/question'
import { errorWords } from '@records/words'
import { MOST_ANSWER, MOST_ANSWERS, MOST_CONTEXT, MOST_MEANS, MOST_QUESTION } from '../limits'
import styles from './edit-question.module.css'

export interface EditQuestionProps extends QuestionsOfProject {
  /** The question as it is now: a save is on its revision. */
  readonly question: ProjectQuestion
  readonly onClose: () => void
}

/** Changes what is asked, and the answers to choose from. */
export const EditQuestion: FC<EditQuestionProps> = ({ question: { id, revision, details }, onClose, ...at }) => {
  const task = useQuestionTask(at)
  const [question, setQuestion] = useState(details.question)
  const [context, setContext] = useState(details.context)
  const [answers, setAnswers] = useState(() => details.answers.map((one) => ({ ...one, key: newId() })))
  const change = (key: string, part: { readonly answer?: string; readonly means?: string }) =>
    setAnswers(answers.map((one) => (one.key === key ? { ...one, ...part } : one)))
  const save = () => {
    const kept = answers.map(({ answer, means }) => ({ answer: answer.trim(), means: means.trim() }))
    const changed = { ...details, question: question.trim(), context: context.trim(), answers: kept }
    task.mutate({ do: 'change', id, revision, details: changed }, { onSuccess: onClose })
  }
  /** Why an answer cannot be saved: it is empty, or there twice. */
  const problemOf = (key: string, answer: string) => {
    if (!answer.trim()) {
      return 'Write an answer, or remove it.'
    }
    const isTwice = answers.some((other) => other.key !== key && other.answer.trim() === answer.trim())
    return isTwice ? 'This answer is there already.' : null
  }
  return (
    <Dialog
      isWide
      title="Edit question"
      action="Save"
      isPending={task.isPending}
      problem={errorWords(task.error)}
      onSubmit={save}
      onClose={onClose}
    >
      <TextField
        label="Question"
        value={question}
        onChange={setQuestion}
        validate={(question) => (question.trim() ? null : 'Write what is to be decided.')}
        maxLength={MOST_QUESTION}
        autoFocus
      />
      <TextArea
        label="What one should know to answer it"
        isOptional
        value={context}
        onChange={setContext}
        maxLength={MOST_CONTEXT}
      />
      {answers.length > 0 && (
        <ul aria-label="Possible answers" className={styles.answers}>
          {answers.map(({ key, answer, means }, at) => (
            <li key={key} className={styles.answer}>
              <TextField
                label={`Answer ${at + 1}`}
                value={answer}
                onChange={(answer) => change(key, { answer })}
                validate={(answer) => problemOf(key, answer)}
                maxLength={MOST_ANSWER}
              />
              <TextField
                label="What it means"
                isOptional
                value={means}
                onChange={(means) => change(key, { means })}
                maxLength={MOST_MEANS}
              />
              <IconButton
                icon="close"
                label="Remove"
                of={`Answer ${at + 1}`}
                onPress={() => setAnswers(answers.filter((other) => other.key !== key))}
              />
            </li>
          ))}
        </ul>
      )}
      {answers.length < MOST_ANSWERS && (
        <div>
          <Button
            kind="quiet"
            icon="plus"
            onPress={() => setAnswers([...answers, { key: newId(), answer: '', means: '' }])}
          >
            Possible answer
          </Button>
        </div>
      )}
    </Dialog>
  )
}
