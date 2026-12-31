import { useMemo } from 'react'

import { findLines } from '@components/code'
import { useCommitFile } from '@records/git'
import type { LiveLinesProps } from './live-lines'

/** What is shown of the lines that a link names: where they are by now, and whether they are still what they were. */
export const useFollowed = ({ codebase, path, text, at }: LiveLinesProps) => {
  const { from, to, commit } = at
  const { data, isPending } = useCommitFile(codebase, commit, path)
  const then = data?.after
  return useMemo(
    () => (commit && isPending ? undefined : findLines(then, text, { from, to }, commit !== undefined)),
    [commit, from, isPending, text, then, to]
  )
}
