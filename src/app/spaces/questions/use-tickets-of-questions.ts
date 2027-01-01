import { useMemo } from 'react'

import type { TicketOfQuestion } from '@features/questions'
import type { ProjectQuestion } from '@ipc/types/project-question'
import type { TrackerSummary } from '@ipc/types/tracker-summary'
import { useTrackersAt, useWork } from '@records/tracker'

export interface TicketsOfQuestionsOptions {
  readonly workspaceId: string
  readonly projectId?: string
  readonly trackers?: readonly TrackerSummary[]
  readonly questions?: readonly ProjectQuestion[]
  /** Whether a question is on screen, which offers all of them. */
  readonly isQuestionShown: boolean
}

/** The items of the project's trackers by their ids. They are read only while a question needs them. */
export const useTicketsOfQuestions = ({
  workspaceId,
  projectId,
  trackers = [],
  questions = [],
  isQuestionShown
}: TicketsOfQuestionsOptions): ReadonlyMap<string, TicketOfQuestion> => {
  const isNeeded = isQuestionShown || questions.some(({ details }) => details.waiting.length > 0)
  const { works } = useWork(
    useTrackersAt(workspaceId, projectId, isNeeded ? trackers.map(({ tracker }) => tracker.id) : [])
  )
  return useMemo(
    () =>
      new Map(
        [...works.values()].flatMap((work) =>
          work.tickets.map((ticket) => {
            const { id, title, kind } = ticket
            const named = { key: work.keyOf(ticket), title, kind }
            return [id, { id, trackerId: work.tracker.id, ...named, isDone: work.isDone(ticket) }] as const
          })
        )
      ),
    [works]
  )
}
