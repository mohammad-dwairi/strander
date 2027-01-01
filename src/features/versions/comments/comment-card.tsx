import { type FC, useEffect, useRef } from 'react'
import { Button as Press } from 'react-aria-components'

import { Button, Icon, MenuItem, MoreMenu } from '@components/controls'
import { Markdown } from '@components/markdown'
import type { DocumentComment } from '@ipc/types/document-comment'
import type { About } from './about'
import { Answer } from './answer'
import { CommentMoment } from './comment-moment'
import styles from './comments.module.css'
import { SayField } from './say-field'

export interface CommentCardProps {
  readonly about: About
  readonly comment: DocumentComment
  readonly now: Date
  /** Whether it is the one that the person looks at, which can be answered. */
  readonly isChosen: boolean
  /** Whether an app answered since they looked last. */
  readonly isNew: boolean
  readonly isBusy: boolean
  /** What is typed as an answer. */
  readonly typed: string
  readonly onType: (text: string) => void
  readonly onChoose: (isChosen: boolean) => void
  readonly onAnswer: () => void
  readonly onClose: (isClosed: boolean) => void
  readonly onDelete: () => void
}

/** A comment on a document, with its answers. */
export const CommentCard: FC<CommentCardProps> = (props) => {
  const { about, comment, now, isChosen, isNew, isBusy, typed, onType, onChoose, onAnswer, onClose, onDelete } = props
  const { id, words, text, isClosed, answers } = comment
  const card = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (isChosen) {
      card.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [isChosen])
  const canAnswer = typed.trim() !== '' && !isBusy
  const send = () => {
    if (canAnswer) {
      onAnswer()
    }
  }
  // What an app changed in one version for it stands once, however many steps it took.
  const shown = answers.filter(
    ({ text, change }, index) =>
      text !== null || answers.findIndex((other) => other.change?.version === change?.version) === index
  )
  return (
    <li ref={card} className={styles.card} data-chosen={isChosen || undefined}>
      <header className={styles.head}>
        <Press
          aria-expanded={isChosen}
          onPress={() => onChoose(!isChosen)}
          className={styles.about}
          data-words={words ? '' : undefined}
        >
          {words?.said ?? 'About the whole document'}
        </Press>
        {isNew && <span role="img" aria-label="New answer" className={styles.news} />}
        <MoreMenu>
          <MenuItem isDanger icon={<Icon name="trash" />} name="Delete…" onAction={onDelete} />
        </MoreMenu>
      </header>
      <div className={`selectable ${styles.small}`}>
        <Markdown text={text} level={3} />
      </div>
      <CommentMoment {...{ comment, now }} />
      {shown.length > 0 && (
        <ul aria-label="Answers" className={styles.answers}>
          {shown.map((answer, index) => (
            <Answer key={index} {...{ about, answer, now }} commentId={id} />
          ))}
        </ul>
      )}
      {isChosen && !isClosed && (
        <SayField label="Answer" text={typed} onChange={onType} onSend={send}>
          {typed.trim() && (
            <Button isDisabled={!canAnswer} onPress={send}>
              Answer
            </Button>
          )}
        </SayField>
      )}
      <div>
        <Button kind="quiet" icon={isClosed ? 'undo' : 'check'} isDisabled={isBusy} onPress={() => onClose(!isClosed)}>
          {isClosed ? 'Open again' : 'Close'}
        </Button>
      </div>
    </li>
  )
}
