import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import { commitFile, type FileOfCommit } from './commit-file'

/** What is known of a file of a commit: its text after it, or null when it cannot be had. */
export interface TextOfCommit {
  readonly isPending: boolean
  readonly text: string | null
}

const textsOf = (
  results: readonly { readonly data?: { readonly after: string | null }; readonly isPending: boolean }[]
): TextOfCommit[] => results.map(({ data, isPending }) => ({ isPending, text: data?.after ?? null }))

const keyOf = ({ codebase, commit, path }: FileOfCommit) => `${codebase.id} ${commit} ${path}`

/** The texts that files had after commits, in the order of the files, and nothing for one that is not asked for. */
export const useCommitFiles = (files: readonly (FileOfCommit | undefined)[]) => {
  const all = useMemo(() => new Map(files.filter((file) => !!file).map((file) => [keyOf(file), file])), [files])
  const texts = useQueries({ queries: [...all.values()].map(commitFile), combine: textsOf })
  return useMemo(() => {
    const keys = [...all.keys()]
    return files.map((file) => (file ? texts[keys.indexOf(keyOf(file))] : undefined))
  }, [all, files, texts])
}
