import { useMemo } from 'react'

import { changedLines, findLines } from '@components/code'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import type { FileStatesOfPullRequest } from '@ipc/types/file-states-of-pull-request'
import type { TourCode } from '@ipc/types/tour-code'
import { type StatesRead, usePullRequestTexts } from '@records/pull-request'
import { type FoundStop, pathOf } from './stop'
import type { PullNow } from './use-pull'

/** A stop with what is asked of GitHub for it. */
interface Asked {
  readonly states: FileStatesOfPullRequest
  /** The commit that has the side of the stop by now. */
  readonly commit: string
  /** The same side when the lines were counted, and by now. Nothing when it is the same commit. */
  readonly since?: FileStatesOfPullRequest
  readonly file?: FileOfPullRequest
}

const askedOf = ({ codebase, read }: PullNow, { file, side, lines, commit }: TourCode): Asked | undefined => {
  if (!codebase || !read) {
    return undefined
  }
  const { base, head, files } = read
  const named = pathOf(file)
  const change = files.find(({ path, pathBefore }) => path === named || (side === 'before' && pathBefore === named))
  const { path, pathBefore } = change ?? { path: named, pathBefore: null }
  const isBefore = side === 'before'
  const now = isBefore ? base : head
  return {
    states: { codebase, base, head, path, pathBefore },
    commit: now,
    file: change,
    since:
      lines && commit && commit !== now
        ? { codebase, base: commit, head: now, path: isBefore ? (pathBefore ?? path) : path, pathBefore: null }
        : undefined
  }
}

/** What is there of a stop, by what was read for it. */
const foundOf = (
  { file, side, lines }: TourCode,
  asked: Asked,
  { data, error }: StatesRead,
  then: StatesRead | undefined
): FoundStop => {
  if (!data || (then && !then.data && !then.error)) {
    return error ? { state: 'failed', error } : { state: 'reading' }
  }
  const text = side === 'before' ? data.before : data.after
  if (text === null) {
    return { state: 'gone' }
  }
  return {
    state: 'there',
    codebase: asked.states.codebase,
    path: pathOf(file),
    text,
    found: lines ? findLines(asked.since ? then?.data?.before : text, text, lines, true) : undefined,
    change: {
      lines: changedLines(data.before ?? '', data.after ?? ''),
      side: side ?? 'after',
      commit: asked.commit,
      file: asked.file
    }
  }
}

/** What there is to say of a stop before its file can be asked for. */
const waiting = ({ isOff, error }: Pick<PullNow, 'isOff' | 'error'>): FoundStop =>
  isOff ? { state: 'off' } : error ? { state: 'failed', error } : { state: 'reading' }

/** Finds the files of some stops as a pull request has them by now, with what it changed. `stops` has to stay the same one. */
export const usePullStops = (stops: readonly TourCode[], pull?: PullNow): readonly FoundStop[] => {
  const asked = useMemo(() => stops.map((stop) => (pull ? askedOf(pull, stop) : undefined)), [pull, stops])
  const states = usePullRequestTexts(useMemo(() => asked.map((one) => one?.states), [asked]))
  const since = usePullRequestTexts(useMemo(() => asked.map((one) => one?.since), [asked]))
  return useMemo(() => {
    const nothing = waiting(pull ?? { isOff: false, error: null })
    return stops.map((stop, at) => {
      const one = asked[at]
      return one ? foundOf(stop, one, states[at]!, since[at]) : nothing
    })
  }, [asked, pull, since, states, stops])
}
