import type { FC, ReactNode } from 'react'
import { v7 as newId } from 'uuid'

import { type DiffNote, type DiffNotes, DiffView } from '@components/code'
import { GitError } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { DiffSide } from '@ipc/types/diff-side'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { ReviewSpot } from '@ipc/types/review-spot'
import { nameOf } from '@records/codebase'
import { ownNameIn, usePullRequestFile } from '@records/pull-request'
import styles from '../github.module.css'
import { CommentForm, OneRemark, OwnComment } from '../review'
import type { ReviewProps } from './pull-request-overview'

interface OneFileProps extends ReviewProps {
  readonly codebase: CodebaseOfProject
  readonly pull: PullRequestRead
  readonly base: string
  readonly file: FileOfPullRequest
  readonly now: Date
}

export const OneFile: FC<OneFileProps> = (props) => {
  const { codebase, pull, base, file } = props
  const { head, from, into } = pull
  const notes = notesOf(props)
  const { data, error, refetch } = usePullRequestFile(codebase, { base, head }, file)
  if (error) {
    return (
      <div className={styles.problem}>
        <GitError error={error} actions={[{ name: 'Try again', onPress: () => void refetch() }]} />
      </div>
    )
  }
  if (!data) {
    return <p className={styles.note}>Asking GitHub…</p>
  }
  const before = file.pathBefore ? `${into}, ${file.pathBefore}` : into
  return (
    <DiffView
      name={nameOf(file.path)}
      before={data.before ?? ''}
      now={data.after ?? ''}
      sides={{ before, now: from }}
      notes={notes}
    />
  )
}

/** What was said of the lines of a file, what the person wants to say, and where they can say more. */
const notesOf = ({
  codebase,
  pull,
  file: { path, hunks },
  now,
  review,
  writing,
  onWrite,
  onStop,
  answerTo
}: OneFileProps): DiffNotes => {
  const { number, head, state } = pull
  const all = new Map<string, DiffNote & { content: ReactNode[] }>()
  const put = (side: DiffSide, line: number, content: ReactNode) => {
    const key = `${side} ${line}`
    const there = all.get(key) ?? { side, line, content: [] }
    there.content.push(content)
    all.set(key, there)
  }
  pull.remarks.forEach((remark, at) => {
    if (remark.path === path && remark.line !== null && !remark.isOutdated) {
      put(
        remark.side,
        remark.line,
        <OneRemark key={`${remark.at} ${at}`} remark={remark} now={now} answerTo={answerTo} />
      )
    }
  })
  // Lines of an older commit can be others by now, so what is about these stands in the overview alone.
  const isHere = (spot: ReviewSpot) => spot.path === path && spot.commit === head
  const isOpen = (id: string) => writing.some((one) => one.id === id)
  for (const comment of review?.comments ?? []) {
    if (isHere(comment) && !isOpen(comment.id)) {
      put(
        comment.side,
        comment.to,
        <OwnComment
          key={comment.id}
          codebase={codebase}
          number={number}
          comment={comment}
          you={ownNameIn(pull)}
          onEdit={onWrite}
        />
      )
    }
  }
  for (const open of writing) {
    if (isHere(open.spot)) {
      put(
        open.spot.side,
        open.spot.to,
        <CommentForm
          key={open.id}
          codebase={codebase}
          number={number}
          open={open}
          onChange={onWrite}
          onClose={() => onStop(open.id)}
        />
      )
    }
  }
  return {
    all: [...all.values()],
    written: writing.filter(({ spot }) => isHere(spot)).map(({ spot: { side, from, to } }) => ({ side, from, to })),
    takes: (side, line) =>
      state === 'open' &&
      hunks.some((hunk) => {
        const [start, count] = side === 'before' ? [hunk.before, hunk.beforeCount] : [hunk.after, hunk.afterCount]
        return line >= start && line < start + count
      }),
    onLines: ({ side, from, to }) =>
      onWrite({
        id: newId(),
        spot: { commit: head, path, side, from, to },
        text: ''
      }),
    refusal:
      state === 'open'
        ? 'GitHub takes comments on the changed lines and the three around them alone.'
        : 'This pull request is not open any more.'
  }
}
