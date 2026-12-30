import { type FC, useState } from 'react'

import { Button, Dialog } from '@components/controls'
import { Markdown } from '@components/markdown'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { ReviewComment } from '@ipc/types/review-comment'
import { nameOf } from '@records/codebase'
import { linesWords, type OpenComment, useWriteReview } from '@records/pull-request'
import { errorWords } from '@records/words'
import { Mark } from './mark'
import { Saying } from './saying'

export interface OwnCommentProps {
  readonly codebase: CodebaseOfProject
  readonly number: number
  readonly comment: ReviewComment
  /** What GitHub calls the person, when that is known. */
  readonly you?: string
  /** Whether the pull request got commits since it was written. */
  readonly isOlder?: boolean
  readonly onEdit: (comment: OpenComment) => void
  readonly onOpenFile?: (path: string) => void
}

/** A comment of the person that is not sent yet. */
export const OwnComment: FC<OwnCommentProps> = ({
  codebase,
  number,
  comment,
  you,
  isOlder = false,
  onEdit,
  onOpenFile
}) => {
  const [isAsked, setAsked] = useState(false)
  const { remove } = useWriteReview(codebase, number)
  const { id, revision, text, commit, path, side, from, to, authorApp } = comment
  return (
    <>
      <Saying
        name={authorApp ?? you}
        by={authorApp ? 'app' : 'own'}
        when={
          onOpenFile ? (
            <>
              on{' '}
              <Button kind="quiet" onPress={() => onOpenFile(path)}>
                {`${nameOf(path)}, ${linesWords(comment)}`}
              </Button>
            </>
          ) : (
            `on ${linesWords(comment)}`
          )
        }
        marks={
          <>
            <Mark of="not-sent" />
            {isOlder && <Mark of="older" />}
          </>
        }
        actions={
          <>
            <Button
              kind="quiet"
              onPress={() =>
                onEdit({
                  id,
                  revision,
                  text,
                  spot: { commit, path, side, from, to }
                })
              }
            >
              Edit
            </Button>
            <Button kind="quiet" onPress={() => setAsked(true)}>
              Delete
            </Button>
          </>
        }
      >
        <Markdown text={text} level={3} from="github" />
      </Saying>
      {isAsked && (
        <Dialog
          title="Delete comment?"
          action="Delete comment"
          kind="danger"
          isPending={remove.isPending}
          problem={remove.error ? errorWords(remove.error) : undefined}
          onSubmit={() => remove.mutate({ id, revision }, { onSuccess: () => setAsked(false) })}
          onClose={() => setAsked(false)}
        >
          <p>The comment is deleted from your review. This can’t be undone.</p>
        </Dialog>
      )}
    </>
  )
}
