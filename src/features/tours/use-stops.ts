import { use, useEffect, useMemo } from 'react'

import { findLines, type Found } from '@components/code'
import { FileLinksContext } from '@components/links'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import type { OneProject } from '@ipc/types/one-project'
import type { TourLines } from '@ipc/types/tour-lines'
import { type FileOfCodebase, useCodeTexts } from '@records/codebase'
import { type FileOfCommit, useCommitFiles } from '@records/git'

/** Lines of a file that somebody is led to. */
export interface Stop {
  /** The name of the folder of a codebase and the way in it, such as `shop/src/Price.java`. */
  readonly file: string
  readonly lines: TourLines | null
  readonly commit: string | null
}

/** What is there of a stop by now. */
export type FoundStop =
  | { readonly state: 'reading' | 'gone' | 'unlinked' }
  | { readonly state: 'failed'; readonly error: CommandError }
  | {
      readonly state: 'there'
      readonly codebase: CodebaseOfProject
      readonly path: string
      readonly text: string
      /** Where its lines are by now. Nothing for a whole file. */
      readonly found?: Found
    }

/** The way within a codebase, of a file that is named with the folder of that first. */
export const pathOf = (file: string) => file.slice(file.indexOf('/') + 1)

export const folderOf = (file: string) => file.slice(0, file.indexOf('/'))

/** Finds the files of some stops, and their lines wherever they went in them. `stops` has to stay the same one. */
export const useStops = (stops: readonly Stop[], { workspaceId, projectId }: OneProject): readonly FoundStop[] => {
  const links = use(FileLinksContext)
  const ask = links?.ask
  useEffect(() => ask?.(stops.map(({ file }) => file)), [ask, stops])
  const foundIn = links?.foundIn
  const files = useMemo(
    () =>
      stops.map(({ file }): FileOfCodebase | undefined => {
        const id = foundIn?.get(file)
        return id === undefined ? undefined : { codebase: { workspaceId, projectId, id }, path: pathOf(file) }
      }),
    [foundIn, projectId, stops, workspaceId]
  )
  const commits = useMemo(
    () =>
      files.map((file, at): FileOfCommit | undefined => {
        const { lines, commit } = stops[at]
        return file && lines && commit ? { ...file, commit } : undefined
      }),
    [files, stops]
  )
  const texts = useCodeTexts(files)
  const before = useCommitFiles(commits)
  const found = useMemo(
    () =>
      stops.map(({ lines, commit }, at): FoundStop | undefined => {
        const file = files[at]
        const { text, error } = texts[at] ?? {}
        if (!file || text === undefined) {
          return error && { state: 'failed', error }
        }
        if (commits[at] && before[at]?.isPending !== false) {
          return { state: 'reading' }
        }
        const found = lines ? findLines(before[at]?.text, text, lines, commit !== null) : undefined
        return { state: 'there', ...file, text, found }
      }),
    [before, commits, files, stops, texts]
  )
  return stops.map(({ file }, at) => {
    const state = links?.states.get(file)
    return state === 'gone' || state === 'unlinked' ? { state } : (found[at] ?? { state: 'reading' })
  })
}
