import { use, useMemo } from 'react'

import { addedBy } from '@records/activity'
import { momentWords } from '@records/words'
import { AgentWork, type FreshPart, useFreshChanges } from './agent-work'

/** What apps at work have just written in an item, by the name of each part. */
export const useFreshParts = (id: string): ReadonlyMap<string, FreshPart> => {
  const { now } = use(AgentWork)
  const changes = useFreshChanges(id)
  return useMemo(() => {
    const parts = new Map<string, FreshPart>()
    // The last one comes first, so it says who and when.
    for (const { app, at, states } of changes) {
      for (const [name, letters] of addedBy(states)) {
        const { letters: known, ...note } = parts.get(name) ?? {
          words: `${app} wrote here`,
          title: `${app}, ${momentWords(at, now)}`,
          letters: []
        }
        parts.set(name, { ...note, letters: new Set([...known, ...letters]) })
      }
    }
    return parts
  }, [changes, now])
}
