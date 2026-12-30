import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import type { PullRequestStart } from '@ipc/types/pull-request-start'
import { commitWords } from '@records/pull-request'

type Ready = Extract<PullRequestStart, { is: 'ready' }>

/** How much a pull request would have, before its lines. */
export const sizeWords = ({ commitCount, changes: { files, isCut } }: Ready) =>
  `${commitWords(commitCount)}, ${files.length}${isCut ? ' or more' : ''} ${files.length === 1 ? 'file' : 'files'},`

/** The lines of all files together. */
export const sumOf = (files: readonly FileOfPullRequest[]) => ({
  additions: files.reduce((sum, { additions }) => sum + additions, 0),
  deletions: files.reduce((sum, { deletions }) => sum + deletions, 0)
})
