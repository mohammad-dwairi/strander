import type { CommandError } from '@ipc/types/command-error'
import type { FileStates } from '@ipc/types/file-states'
import type { FileStatesOfPullRequest } from '@ipc/types/file-states-of-pull-request'
import { useEachRead } from '@records/reading'
import { fileStates } from './file-states'

/** What is known of a file at two commits. */
export interface StatesRead {
  readonly data?: FileStates
  readonly error: CommandError | null
}

const knownOf = ({ data, error }: StatesRead): StatesRead => ({ data, error })

/** The texts of files at two commits each, in the order of the files, and nothing for one that is not asked for. */
export const usePullRequestTexts = (files: readonly (FileStatesOfPullRequest | undefined)[]) =>
  useEachRead(files, fileStates, knownOf)
