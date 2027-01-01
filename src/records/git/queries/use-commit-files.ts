import type { UseQueryResult } from '@tanstack/react-query'

import { useEachRead } from '@records/reading'
import { commitFile, type FileOfCommit } from './commit-file'

/** What is known of a file of a commit: its text after it, or null when it cannot be had. */
export interface TextOfCommit {
  readonly isPending: boolean
  readonly text: string | null
}

const knownOf = ({ data, isPending }: UseQueryResult<{ readonly after: string | null }>): TextOfCommit => ({
  isPending,
  text: data?.after ?? null
})

/** The texts that files had after commits, in the order of the files, and nothing for one that is not asked for. */
export const useCommitFiles = (files: readonly (FileOfCommit | undefined)[]) => useEachRead(files, commitFile, knownOf)
