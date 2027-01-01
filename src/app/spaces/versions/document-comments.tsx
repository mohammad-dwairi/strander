import { type FC, useEffect, useState } from 'react'
import { v7 as newId } from 'uuid'

import { ChangedApart, CommentList, NewComment } from '@features/versions'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { type CommentTask, useCommentTask, useDocumentComments } from '@records/document-comment'
import type { Writings } from '@records/item'
import { useOpenWriting } from '@records/saving'
import { useChangedApart, useVersions, useVersionTask } from '@records/version'
import type { CommentState } from './use-comment-state'

export interface DocumentCommentsProps {
  readonly document: ItemOfPlace
  readonly writings: Writings
  readonly now: Date
  readonly state: CommentState
}

/** The comments on a document. Whoever has them on screen has seen the answers. */
export const DocumentComments: FC<DocumentCommentsProps> = ({ document, writings, now, state }) => {
  const { data: comments = [], error } = useDocumentComments(document)
  const { data: list } = useVersions(document)
  const versions = list?.versions ?? []
  const { mutate, isPending, error: refusal } = useCommentTask(document)
  const version = useVersionTask(document, writings)
  const apart = useChangedApart(document, versions, comments)
  const draft = useOpenWriting(writings, document.id)?.draft
  const text = draft?.content.kind === 'document' ? draft.content.text : undefined

  // The dots stay as long as the panel does, although the answers count as seen at once.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set())
  const unseen = comments.filter(({ isNew }) => isNew).map(({ id }) => id)
  if (unseen.some((id) => !fresh.has(id))) {
    setFresh(new Set([...fresh, ...unseen]))
  }
  const answered = unseen.join(' ')
  useEffect(() => {
    if (answered) {
      mutate({ do: 'see' })
    }
  }, [answered, mutate])

  const onTask = (task: CommentTask, done?: () => void) => mutate(task, { onSuccess: done })
  const onWrite = (text: string) =>
    void writings.changeAt(document, (draft) =>
      draft.content.kind === 'document' ? { ...draft, content: { ...draft.content, text } } : draft
    )
  const started = state.drafts.get(document.id)
  return (
    <CommentList
      about={{ document, versions, comments, text, onWrite }}
      title={draft?.title ?? ''}
      now={now}
      error={error ?? refusal ?? version.error}
      fresh={fresh}
      isBusy={isPending}
      chosen={state.chosen}
      typed={state.typed}
      onType={state.type}
      onChoose={state.choose}
      onTask={onTask}
      writing={
        started && (
          <NewComment
            draft={started}
            isBusy={isPending}
            onDraft={(draft) => state.draft(document.id, draft)}
            onSend={() => {
              const id = newId()
              onTask({ do: 'add', id, words: started.words, text: started.text.trim() }, () => {
                state.draft(document.id)
                state.choose(id)
              })
            }}
          />
        )
      }
      apart={
        apart && (
          <ChangedApart
            of={apart}
            now={text}
            onWrite={onWrite}
            onFine={() => version.mutate({ do: 'see', number: versions[0].number })}
          />
        )
      }
    />
  )
}
