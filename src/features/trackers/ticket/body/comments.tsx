import { type FC, useState, useSyncExternalStore } from 'react'
import { v7 as newId } from 'uuid'

import { Button, Dialog, Icon, MenuItem, MoreMenu } from '@components/controls'
import { Face } from '@components/face'
import { Markdown } from '@components/markdown'
import type { Comment } from '@ipc/types/comment'
import type { TicketWritings } from '@records/tracker'
import { sentenceMoment } from '@records/words'
import { CommentField } from './comment-field'
import { Heading } from './heading'
import styles from './ticket-body.module.css'
import type { Run } from './ticket-run'

interface CommentsProps {
  readonly id: string
  readonly comments: readonly Comment[]
  readonly writings: TicketWritings
  readonly now: Date
  readonly isSending: boolean
  readonly onTask: Run
}

/** What was said about a ticket, the oldest first, and room to say more. */
export const Comments: FC<CommentsProps> = ({ id, comments, writings, now, isSending, onTask }) => {
  // What is typed and not sent is there again when the person comes back.
  const typed = useSyncExternalStore(writings.subscribe, writings.comments).get(id) ?? ''
  const [editing, setEditing] = useState<{ id: string; text: string }>()
  const [deleted, setDeleted] = useState<Comment>()
  const send = async () => {
    const text = typed.trim()
    if (!text || isSending) {
      return
    }
    if (await onTask({ do: 'add-comment', commentId: newId(), text })) {
      // What was typed meanwhile is not sent yet.
      if (writings.comments().get(id) === typed) {
        writings.comment(id, '')
      }
    }
  }
  const keep = async ({ id, revision }: Comment) => {
    const text = editing?.text.trim()
    if (!text || isSending) {
      return
    }
    if (await onTask({ do: 'change-comment', commentId: id, revision, text })) {
      // What was typed meanwhile, here or in another comment, is not saved yet.
      setEditing((now) => (now?.id === id && now.text === editing?.text ? undefined : now))
    }
  }
  return (
    <section aria-label="Comments">
      <Heading note={comments.length > 0 ? String(comments.length) : undefined}>Comments</Heading>
      <ul className={styles.comments}>
        {comments.map((comment) => {
          const isEditing = editing?.id === comment.id
          const isChanged = comment.updatedAt !== comment.createdAt
          return (
            <li key={comment.id} className={styles.comment} data-own={!comment.authorApp || undefined}>
              <Face name={comment.authorApp ?? undefined} tone={comment.authorApp ? 'app' : 'own'} />
              <header className={styles.said}>
                <span className={styles.who}>{comment.authorApp ?? 'You'}</span>
                <span className={styles.when}>
                  {sentenceMoment(comment.createdAt, now)}
                  {isChanged && ', edited'}
                </span>
                <MoreMenu>
                  <MenuItem
                    icon={<Icon name="pencil" />}
                    name="Edit"
                    onAction={() => setEditing({ id: comment.id, text: comment.text })}
                  />
                  <MenuItem isDanger icon={<Icon name="trash" />} name="Delete…" onAction={() => setDeleted(comment)} />
                </MoreMenu>
              </header>
              {isEditing ? (
                <CommentField
                  label="Edit the comment"
                  text={editing.text}
                  onChange={(text) => setEditing({ ...editing, text })}
                  autoFocus
                  onSend={() => void keep(comment)}
                >
                  <Button onPress={() => setEditing(undefined)}>Cancel</Button>
                  <Button kind="primary" isDisabled={!editing.text.trim()} onPress={() => void keep(comment)}>
                    Save
                  </Button>
                </CommentField>
              ) : (
                <div className={`selectable ${styles.words}`}>
                  <Markdown text={comment.text} level={3} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className={styles.comment}>
        <Face tone="own" />
        <CommentField
          label="Write a comment"
          text={typed}
          onChange={(text) => writings.comment(id, text)}
          onSend={() => void send()}
        >
          {typed.trim() && <Button onPress={() => void send()}>Comment</Button>}
        </CommentField>
      </div>
      {deleted && (
        <Dialog
          title="Delete this comment?"
          action="Delete comment"
          kind="danger"
          isPending={isSending}
          onSubmit={() => {
            const { id, revision } = deleted
            void onTask({ do: 'delete-comment', commentId: id, revision }).then(() => setDeleted(undefined))
          }}
          onClose={() => setDeleted(undefined)}
        >
          <p>The comment is deleted. This can’t be undone.</p>
        </Dialog>
      )}
    </section>
  )
}
