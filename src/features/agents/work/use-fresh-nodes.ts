import { use, useMemo } from 'react'

import { changedNodes } from '@records/activity'
import { momentWords } from '@records/words'
import { AgentWork, useFreshChanges } from './agent-work'

/** How long ago a change was just now, in milliseconds. */
const JUST = 2 * 60_000

const whenWords = (at: string, now: Date) =>
  now.getTime() - new Date(at).getTime() < JUST ? 'just now' : momentWords(at, now)

/** The nodes of a canvas that apps at work have just added or changed, each with who was the last to do it, and when. */
export const useFreshNodes = (id: string): ReadonlyMap<string, string> => {
  const { now } = use(AgentWork)
  const changes = useFreshChanges(id)
  return useMemo(
    // The last one comes first, so it is the one that stays.
    () =>
      new Map(
        changes
          .toReversed()
          .flatMap(({ app, at, states }) =>
            changedNodes(states).map((node) => [node, `${app}, ${whenWords(at, now)}`] as const)
          )
      ),
    [changes, now]
  )
}
