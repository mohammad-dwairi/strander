import { use } from 'react'

import { momentWords } from '@records/words'
import { AgentWork, isOf } from './agent-work'

export interface TicketNote {
  /** The app, and its agent when it names one. */
  readonly app: string
  /** What it did or does, with its name. */
  readonly words: string
}

/**
 * What a card says of the apps at a ticket: who has it, as long as it is not done, or else what one at work did to it last,
 * "Moved by Claude Code, 10:31". Nothing when none did.
 */
export const useTicketNote = (id: string, isDone: boolean): TicketNote | undefined => {
  const { done, claims, now } = use(AgentWork)
  const claim = claims.find(({ ticketId }) => ticketId === id)
  if (claim && !isDone) {
    return { app: claim.app, words: `${claim.app} has it` }
  }
  const last = done.find(({ place }) => isOf(place, id))
  if (!last?.app) {
    return undefined
  }
  const { did, app, at } = last
  const verb = did.do === 'move-to' || did.do === 'reorder' ? 'Moved' : did.do === 'create' ? 'Created' : 'Changed'
  return { app, words: `${verb} by ${app}, ${momentWords(at, now)}` }
}
