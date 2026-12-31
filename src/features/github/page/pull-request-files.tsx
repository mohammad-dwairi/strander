import type { FC } from 'react'

import { Banner } from '@components/controls'
import { GitError } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import { useMarkViewed, usePullRequestFiles, useViewedFiles } from '@records/pull-request'
import { errorWords } from '@records/words'
import { FileColumns } from '../files'
import styles from '../github.module.css'
import { OneFile } from './one-file'
import type { ReviewProps } from './pull-request-overview'

export interface PullRequestFilesProps extends ReviewProps {
  readonly codebase: CodebaseOfProject
  readonly pull: PullRequestRead
  /** The way of the chosen file, or nothing for the first one. */
  readonly path?: string
  readonly onPath: (path: string) => void
  readonly now: Date
}

/** The files that a pull request changes, and what it changes in the chosen one. */
export const PullRequestFiles: FC<PullRequestFilesProps> = ({ codebase, pull, path, onPath, ...rest }) => {
  const { data, error, refetch } = usePullRequestFiles(codebase, pull)
  const { data: marks, error: marksError } = useViewedFiles(codebase, pull.number)
  const mark = useMarkViewed(codebase, pull.number)
  const viewed = marks && {
    of: (path: string) => {
      const found = marks.find((file) => file.path === path)
      return found && (found.isChanged ? ('changed' as const) : ('viewed' as const))
    },
    onMark: ({ path }: FileOfPullRequest, isViewed: boolean) => mark.mutate({ path, isViewed })
  }
  const notMarked = mark.error ?? marksError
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
  return (
    <>
      {notMarked && (
        <div className={styles.problem}>
          <Banner>{`The files that you viewed are not up to date. ${errorWords(notMarked)}`}</Banner>
        </div>
      )}
      <FileColumns
        of="pull request"
        files={data.files}
        isCut={data.isCut}
        path={path}
        onPath={onPath}
        viewed={viewed}
        diffOf={(file) => (
          <OneFile key={file.path} codebase={codebase} pull={pull} base={data.base} file={file} {...rest} />
        )}
      />
    </>
  )
}
