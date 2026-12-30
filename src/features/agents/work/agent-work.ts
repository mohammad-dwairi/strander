import { createContext, use } from 'react'

import type { Activity } from '@ipc/types/activity'
import type { ActivityOfPlace } from '@ipc/types/activity-of-place'
import type { Agent } from '@ipc/types/agent'
import type { Claim } from '@ipc/types/claim'
import { useChangedTexts } from '@records/activity'

/** The most changes of one text that are marked in it. */
const MOST = 5

interface Work {
  readonly workspaceId: string
  readonly now: Date
  /** The apps that are at work now. */
  readonly agents: readonly Agent[]
  /** What these did a short while ago and nobody took back, the last first. */
  readonly done: readonly Activity[]
  /** Who has taken which ticket. */
  readonly claims: readonly Claim[]
}

export const AgentWork = createContext<Work>({
  workspaceId: '',
  now: new Date(0),
  agents: [],
  done: [],
  claims: []
})

export const isOf = (place: ActivityOfPlace | undefined, id: string) =>
  place !== undefined && 'id' in place && place.id === id

/** What apps at work have just written in a part of an item. */
export interface FreshPart {
  /** Who it was: "Claude Code wrote here". */
  readonly words: string
  /** The same with the time: "Claude Code, 10:34". */
  readonly title: string
  /** The letters of each new sentence, as `newSentences` gives them. */
  readonly letters: ReadonlySet<string>
}

/** The last changes that apps at work made to an item, the last first. */
export const useFreshChanges = (id: string) => {
  const { workspaceId, done } = use(AgentWork)
  return useChangedTexts(
    done
      .filter(({ place, did }) => isOf(place, id) && did.do === 'change')
      .slice(0, MOST)
      .map((one) => ({ workspaceId, id: one.id }))
  )
}
