import { type FC, type ReactNode, useState } from 'react'
import { Button as Press } from 'react-aria-components'

import { Banner, Dialog, Icon } from '@components/controls'
import { Nothing } from '@components/nothing'
import type { CommandError } from '@ipc/types/command-error'
import type { DocumentComment } from '@ipc/types/document-comment'
import type { CommentTask } from '@records/document-comment'
import { errorWords } from '@records/words'
import type { About } from './about'
import { CommentCard } from './comment-card'
import styles from './comments.module.css'
import { TellSession } from './tell-session'

export interface CommentListProps {
  readonly about: About
  readonly title: string
  readonly now: Date
  readonly error: CommandError | null
  readonly chosen?: string
  /** The ids of those with an answer that the person had not seen before. */
  readonly fresh: ReadonlySet<string>
  readonly isBusy: boolean
  /** What is typed as an answer, by the id of the comment. */
  readonly typed: ReadonlyMap<string, string>
  readonly onType: (id: string, text: string) => void
  readonly onChoose: (id?: string) => void
  readonly onTask: (task: CommentTask, done?: () => void) => void
  /** The comment that is being written. */
  readonly writing: ReactNode
  /** What was changed without one. */
  readonly apart: ReactNode
}

/** Whether the person waits for an app to look at it. */
const isWaiting = ({ isClosed, readBy }: DocumentComment) => !isClosed && !readBy

/** What was said about a document. */
export const CommentList: FC<CommentListProps> = (props) => {
  const { about, title, now, error, chosen, fresh, isBusy, typed, onType, onChoose, onTask, writing, apart } = props
  const { comments } = about
  const [areClosedShown, setClosedShown] = useState(false)
  const [deleted, setDeleted] = useState<string>()
  const closed = comments.filter(({ isClosed }) => isClosed)
  const draw = (comment: DocumentComment) => {
    const { id } = comment
    return (
      <CommentCard
        key={id}
        {...{ about, comment, now, isBusy }}
        isChosen={id === chosen}
        isNew={fresh.has(id)}
        typed={typed.get(id) ?? ''}
        onType={(text) => onType(id, text)}
        onChoose={(isChosen) => onChoose(isChosen ? id : undefined)}
        onAnswer={() => onTask({ do: 'answer', id, text: (typed.get(id) ?? '').trim() }, () => onType(id, ''))}
        onClose={(isClosed) => onTask({ do: isClosed ? 'close' : 'open again', id })}
        onDelete={() => setDeleted(id)}
      />
    )
  }
  return (
    <>
      <div className={styles.content}>
        {error && <Banner>{errorWords(error)}</Banner>}
        {writing}
        {comments.length === 0 && !writing && (
          <Nothing title="No comments yet">
            Select words in the text and press Comment, or comment on the whole document with the plus above.
          </Nothing>
        )}
        {closed.length < comments.length && (
          <ul aria-label="Open comments" className={styles.cards}>
            {comments.filter(({ isClosed }) => !isClosed).map(draw)}
          </ul>
        )}
        {apart}
        {closed.length > 0 && (
          <>
            <Press
              aria-expanded={areClosedShown}
              onPress={() => setClosedShown(!areClosedShown)}
              className={styles.fold}
            >
              <Icon name={areClosedShown ? 'chevron-down' : 'chevron-right'} />
              {closed.length === 1 ? '1 closed comment' : `${closed.length} closed comments`}
            </Press>
            {areClosedShown && (
              <ul aria-label="Closed comments" className={styles.cards}>
                {closed.map(draw)}
              </ul>
            )}
          </>
        )}
      </div>
      {comments.some(isWaiting) && <TellSession title={title} />}
      {deleted && (
        <Dialog
          title="Delete this comment?"
          action="Delete comment"
          kind="danger"
          isPending={isBusy}
          onSubmit={() => onTask({ do: 'delete', id: deleted }, () => setDeleted(undefined))}
          onClose={() => setDeleted(undefined)}
        >
          <p>The comment and its answers are deleted. This can’t be undone.</p>
        </Dialog>
      )}
    </>
  )
}
