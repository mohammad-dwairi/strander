import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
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

const textsOf = (
  results: readonly { readonly data?: { readonly text: string }; readonly error: CommandError | null }[]
): TextOfFile[] => results.map(({ data, error }) => ({ text: data?.text, error: error ?? undefined }))

const keyOf = ({ codebase, path }: FileOfCodebase) => `${codebase.id} ${path}`

/**
 * The texts of files as the disk has them, in the order of the files, and once more every few seconds. There is nothing
 * for one that is not asked for.
 */
export const useCodeTexts = (files: readonly (FileOfCodebase | undefined)[]) => {
  const all = useMemo(() => new Map(files.filter((file) => !!file).map((file) => [keyOf(file), file])), [files])
  const texts = useQueries({
    queries: [...all.values()].map(({ codebase, path }) => ({
      ...codeText(codebase, path),
      refetchInterval: LINKS_AGAIN
    })),
    combine: textsOf
  })
  return useMemo(() => {
    const keys = [...all.keys()]
    return files.map((file) => (file ? texts[keys.indexOf(keyOf(file))] : undefined))
  }, [all, files, texts])
}
