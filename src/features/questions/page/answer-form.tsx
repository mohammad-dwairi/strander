import { type FC, useId } from 'react'
import { Radio, RadioGroup } from 'react-aria-components'

import { Button, TextArea, TextField } from '@components/controls'
import type { GivenAnswer } from '@ipc/types/given-answer'
import type { QuestionDetails } from '@ipc/types/question-details'
import type { Suggestion } from '@ipc/types/suggestion'
import type { QuestionAnswer } from '@records/question'
import { MOST_ANSWER, MOST_WHY } from '../limits'
import styles from './question-page.module.css'

export type AnswerDraft = Omit<QuestionAnswer, 'question'>

export interface AnswerFormProps {
  readonly details: QuestionDetails
  readonly suggestion: Suggestion | null
  /** What the person chose and typed so far. */
  readonly draft?: AnswerDraft
  readonly isPending: boolean
  readonly onDraft: (draft: AnswerDraft) => void
  readonly onDecide: (answer: GivenAnswer) => void
}

const nothingChosen: AnswerDraft = { isOther: false, own: '', why: '' }

/** The value of the choice that no answer has: one is never longer than the core takes. */
const OTHER = 'o'.repeat(MOST_ANSWER + 1)

/** Claude Code suggests this: “It is fast.” */
const suggestedHere = ({ app, says }: Suggestion) =>
  `${app ?? 'Somebody'} suggests this${says.why ? `: “${says.why}”` : ''}`

/** Decides a question: one of the possible answers or another one, and why. */
export const AnswerForm: FC<AnswerFormProps> = ({
  details,
  suggestion,
  draft = nothingChosen,
  isPending,
  onDraft,
  onDecide
}) => {
  const headingId = useId()
  const isListed = details.answers.some(({ answer }) => answer === suggestion?.says.answer)
  // One that is suggested is there to choose too when it is none of the others.
  const answers =
    suggestion && !isListed ? [{ answer: suggestion.says.answer, means: '' }, ...details.answers] : details.answers
  // The one that was chosen can be gone, when an app changed the question meanwhile.
  const chosen = answers.find(({ answer }) => answer === draft.chosen)?.answer
  const isOther = answers.length === 0 || draft.isOther
  const answer = isOther ? draft.own.trim() : chosen
  return (
    <form
      className={styles.answering}
      onSubmit={(event) => {
        event.preventDefault()
        if (answer && !isPending) {
          onDecide({ answer, why: draft.why.trim() })
        }
      }}
    >
      {answers.length > 0 && (
        <section>
          <h2 id={headingId} className={styles.heading}>
            Possible answers
          </h2>
          <RadioGroup
            aria-labelledby={headingId}
            className={styles.answers}
            value={isOther ? OTHER : (chosen ?? null)}
            onChange={(value) =>
              onDraft({ ...draft, isOther: value === OTHER, chosen: value === OTHER ? undefined : value })
            }
          >
            {answers.map(({ answer, means }) => (
              <Radio key={answer} value={answer} className={styles.option}>
                <span className={styles.dot} />
                <span className={styles.words}>
                  <span className={styles.answer}>{answer}</span>
                  {means && <span className={styles.means}>{means}</span>}
                  {suggestion?.says.answer === answer && (
                    <span className={styles.suggested}>{suggestedHere(suggestion)}</span>
                  )}
                </span>
              </Radio>
            ))}
            <Radio value={OTHER} className={styles.option}>
              <span className={styles.dot} />
              <span className={styles.answer}>Something else</span>
            </Radio>
          </RadioGroup>
        </section>
      )}
      {isOther && (
        <TextField
          label="Your answer"
          value={draft.own}
          onChange={(own) => onDraft({ ...draft, isOther: true, own })}
          maxLength={MOST_ANSWER}
        />
      )}
      {(isOther || chosen !== undefined) && (
        <TextArea
          label="Why"
          placeholder="So that nobody has to ask again. You can leave it empty."
          rows={2}
          value={draft.why}
          onChange={(why) => onDraft({ ...draft, isOther, why })}
          maxLength={MOST_WHY}
        />
      )}
      <div className={styles.foot}>
        <p className={styles.note}>AI apps can suggest an answer. Only you decide.</p>
        <Button kind="primary" type="submit" isDisabled={!answer} isPending={isPending}>
          Decide
        </Button>
      </div>
    </form>
  )
}
