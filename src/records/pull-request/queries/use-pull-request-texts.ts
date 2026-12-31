import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import type { CommandError } from '@ipc/types/command-error'
import type { FileStates } from '@ipc/types/file-states'
import type { FileStatesOfPullRequest } from '@ipc/types/file-states-of-pull-request'
import { fileStates } from './file-states'

/** What is known of a file at two commits. */
export interface StatesRead {
  readonly data?: FileStates
  readonly error: CommandError | null
}

const combine = (results: readonly StatesRead[]): StatesRead[] => results.map(({ data, error }) => ({ data, error }))

const keyOf = (asked: FileStatesOfPullRequest) => JSON.stringify(asked)

/** The texts of files at two commits each, in the order of the files, and nothing for one that is not asked for. */
export const usePullRequestTexts = (files: readonly (FileStatesOfPullRequest | undefined)[]) => {
  const all = useMemo(() => new Map(files.filter((file) => !!file).map((file) => [keyOf(file), file])), [files])
  const texts = useQueries({ queries: [...all.values()].map(fileStates), combine })
  return useMemo(() => {
    const keys = [...all.keys()]
    return files.map((file) => (file ? texts[keys.indexOf(keyOf(file))] : undefined))
  }, [all, files, texts])
}
