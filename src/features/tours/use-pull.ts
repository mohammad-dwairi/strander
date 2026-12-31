import { useMemo } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import type { OneProject } from '@ipc/types/one-project'
import type { TourPull } from '@ipc/types/tour-pull'
import { codebaseName, useCodebases } from '@records/codebase'
import { usePullRequest, usePullRequestFiles } from '@records/pull-request'

/** The pull request that a tour leads through, as it is by now. */
export interface PullNow extends TourPull {
  /** The codebase that leads to its repository. Nothing until that is known, and where none does or may. */
  readonly codebase?: CodebaseOfProject
  /** The name of the folder of that, with which the files of the tour begin. */
  readonly folder?: string
  /** Whether no codebase of the project leads there, or the person did not turn that on. */
  readonly isOff: boolean
  readonly error: CommandError | null
  /** What it changes, once that is read: from which commit to which one. */
  readonly read?: {
    readonly base: string
    readonly head: string
    readonly files: readonly FileOfPullRequest[]
    /** Whether somebody can still comment on it. */
    readonly isOpen: boolean
  }
}

/** Follows the pull request of a tour. Nothing is asked for a tour of the code. */
export const usePull = (pull: TourPull | null, { workspaceId, projectId }: OneProject): PullNow | undefined => {
  const { data: codebases } = useCodebases(workspaceId, pull ? projectId : undefined)
  const found = useMemo(() => {
    const own = codebases?.find(({ pullRequestsOf }) => pullRequestsOf === pull?.repository)
    return own && { codebase: { workspaceId, projectId, id: own.id }, folder: codebaseName(own) }
  }, [codebases, projectId, pull, workspaceId])
  const codebase = found?.codebase
  const { data: now, error } = usePullRequest(codebase, pull?.number ?? 0)
  const { data: changed, error: filesError } = usePullRequestFiles(codebase, now)
  const { head, state } = now ?? {}
  // It is asked every minute, and nothing is found anew while the same commits are there.
  const read = useMemo(
    () => (changed && head ? { ...changed, head, isOpen: state === 'open' } : undefined),
    [changed, head, state]
  )
  const isOff = codebases !== undefined && !found
  const refused = error ?? filesError
  return useMemo(
    () => (pull ? { ...pull, ...found, isOff, error: refused, read } : undefined),
    [found, isOff, pull, read, refused]
  )
}
