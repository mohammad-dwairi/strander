import type { ProjectQuestion } from '@ipc/types/project-question'
import { andWords, nearMoment, sentenceMoment } from '@records/words'
import type { TicketOfQuestion } from './ticket-of-question'

/** "Claude Code, today at 18:41", and that it was decided once when it was. */
export const askedWords = ({ authorApp, createdAt, earlier }: ProjectQuestion, now: Date) =>
  `${authorApp ?? 'You'}, ${nearMoment(createdAt, now)}${earlier.length > 0 ? ', reopened' : ''}`

/** The same in a sentence. */
export const askedSentence = ({ authorApp, createdAt, earlier }: ProjectQuestion, now: Date) =>
  `Asked by ${authorApp ?? 'you'} ${sentenceMoment(createdAt, now)}${earlier.length > 0 ? ', and reopened by you' : ''}`

/** "Claude Code suggests: One hour" */
export const suggestedWords = ({ suggestion }: ProjectQuestion) =>
  suggestion ? `${suggestion.app ?? 'Somebody'} suggests: ${suggestion.says.answer}` : undefined

/** "PAY-7 waits for it", as far as it is known which ones do. */
export const waitsWords = ({ details }: ProjectQuestion, tickets: ReadonlyMap<string, TicketOfQuestion>) => {
  const keys = details.waiting.flatMap((id) => {
    const ticket = tickets.get(id)
    return ticket && !ticket.isDone ? ticket.key : []
  })
  return keys.length > 0 ? `${andWords(keys)} ${keys.length === 1 ? 'waits' : 'wait'} for it` : undefined
}
