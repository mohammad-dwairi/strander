import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'

/** What the person is done with, of the files that a pull request changes. */
export interface ViewedFiles {
  /** Nothing for a file that they did not mark, and `changed` for one that is another one since. */
  readonly of: (path: string) => 'viewed' | 'changed' | undefined
  readonly onMark: (file: FileOfPullRequest, isViewed: boolean) => void
}
