import { use, useEffect, useMemo } from 'react'

import { findLines } from '@components/code'
import { FileLinksContext } from '@components/links'
import type { OneProject } from '@ipc/types/one-project'
import type { TourCode } from '@ipc/types/tour-code'
import { type FileOfCodebase, useCodeTexts } from '@records/codebase'
import { type FileOfCommit, useCommitFiles } from '@records/git'
import { type FoundStop, pathOf } from './stop'

/** Finds the files of some stops as they are on this Mac, and their lines wherever they went in them. `stops` has to stay the same one. */
export const useCodeStops = (
  stops: readonly TourCode[],
  { workspaceId, projectId }: OneProject
): readonly FoundStop[] => {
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
