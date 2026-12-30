import { type FC, type SubmitEvent, useState } from 'react'
import { Button as RowButton, Input, TextField } from 'react-aria-components'

import { Banner, Button } from '@components/controls'
import type { Question } from '@ipc/types/question'
import { useAnswer } from '@records/agent'
import { errorWords } from '@records/words'
import styles from './agents.module.css'

interface AskProps {
  readonly question: Question
}

/** A question of an app, with the answers that it offers and room for another one. */
export const Ask: FC<AskProps> = ({ question }) => {
  const [typed, setTyped] = useState('')
  const answer = useAnswer()
  const send = (text: string) => answer.mutate({ questionId: question.id, text })
  const isSent = answer.isPending || answer.isSuccess
  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (typed.trim() && !isSent) {
      send(typed.trim())
    }
  }
  return (
    <>
      {question.choices.length > 0 && (
        <div className={styles.choices}>
          {question.choices.map((choice, at) => (
            <RowButton key={at} className={styles.choice} isDisabled={isSent} onPress={() => send(choice)}>
              {choice}
            </RowButton>
          ))}
        </div>
      )}
      <form className={styles.other} onSubmit={submit}>
        <TextField
          aria-label={question.choices.length ? 'Another answer' : 'Answer'}
          value={typed}
          onChange={setTyped}
          maxLength={2000}
          className={styles.field}
        >
          <Input className={styles.input} placeholder={question.choices.length ? 'Another answer' : 'Answer'} />
        </TextField>
        <Button kind="primary" type="submit" isDisabled={!typed.trim() || isSent}>
          Send
        </Button>
      </form>
      {answer.error && <Banner>{errorWords(answer.error)}</Banner>}
    </>
  )
}
