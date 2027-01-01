import type { UseQueryResult } from '@tanstack/react-query'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import { useEachRead } from '@records/reading'
import { LINKS_AGAIN } from './cache'
import { codeText } from './code-text'

export interface FileOfCodebase {
  readonly codebase: CodebaseOfProject
  readonly path: string
}

/** What is known of the text of a file. Neither is there until it was read. */
export interface TextOfFile {
  readonly text?: string
  readonly error?: CommandError
}

const knownOf = ({ data, error }: UseQueryResult<{ readonly text: string }>): TextOfFile => ({
  text: data?.text,
  error: error ?? undefined
})

const queryOf = ({ codebase, path }: FileOfCodebase) => ({ ...codeText(codebase, path), refetchInterval: LINKS_AGAIN })

/**
 * The texts of files as the disk has them, in the order of the files, and once more every few seconds. There is nothing
 * for one that is not asked for.
 */
export const useCodeTexts = (files: readonly (FileOfCodebase | undefined)[]) => useEachRead(files, queryOf, knownOf)
