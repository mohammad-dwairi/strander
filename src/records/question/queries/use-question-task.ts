import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { GivenAnswer } from '@ipc/types/given-answer'
import type { ProjectQuestion } from '@ipc/types/project-question'
import type { QuestionDetails } from '@ipc/types/question-details'
import type { QuestionsOfProject } from '@ipc/types/questions-of-project'
import { changeAndReadAgain, noteSaved } from '@records/saving'
import { keyOf } from './cache'

/** Something that is done with a question. The caller keeps the id of a new one for another try. */
type QuestionTask =
  | { readonly do: 'ask'; readonly id: string; readonly details: QuestionDetails }
  | {
      readonly do: 'change'
      readonly id: string
      readonly revision: number
      readonly details: QuestionDetails
    }
  | {
      readonly do: 'decide'
      readonly id: string
      readonly revision: number
      readonly answer: GivenAnswer
    }
  | { readonly do: 'reopen' | 'delete'; readonly id: string; readonly revision: number }

const send = (at: QuestionsOfProject, task: QuestionTask): Promise<ProjectQuestion | null> => {
  switch (task.do) {
    case 'ask':
      return call('ask_question', { ...at, id: task.id, details: task.details })
    case 'change':
      return call('change_question', { ...at, id: task.id, revision: task.revision, details: task.details })
    case 'decide':
      return call('decide_question', { ...at, id: task.id, revision: task.revision, answer: task.answer })
    case 'reopen':
      return call('reopen_question', { ...at, id: task.id, revision: task.revision })
    case 'delete':
      return call('delete_question', { ...at, id: task.id, revision: task.revision })
  }
}

/** Does something with a question. After a refusal all are read again, so another try is on what is there now. */
export const useQuestionTask = (at: QuestionsOfProject) => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (task: QuestionTask) => send(at, task),
    onSuccess: async (answer, { id }) => {
      noteSaved(cache, at.workspaceId)
      await changeAndReadAgain<ProjectQuestion[]>(cache, keyOf(at), (questions) => {
        const others = questions?.filter((other) => other.id !== id)
        return others && (answer ? [answer, ...others] : others)
      })
    },
    onError: () => cache.invalidateQueries({ queryKey: keyOf(at) })
  })
}
