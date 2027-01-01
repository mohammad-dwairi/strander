import { createListeners } from '@components/listeners'

/** A question that the person is about to ask. */
export interface QuestionStart {
  readonly question: string
  readonly context: string
  readonly labels: readonly string[]
}

/** An answer that the person has not decided yet. */
export interface QuestionAnswer {
  /** The question that it is for, to name it. */
  readonly question: string
  /** The one of the possible answers that is chosen, or nothing for another one. */
  readonly chosen?: string
  readonly isOther: boolean
  /** The other one. */
  readonly own: string
  readonly why: string
}

interface Kept<Draft> {
  readonly projectId: string
  readonly draft: Draft
}

export const isTyped = ({ own, why }: QuestionAnswer) => Boolean(own.trim() || why.trim())

const without = <Draft>(all: ReadonlyMap<string, Kept<Draft>>, isDropped: (id: string, projectId: string) => boolean) =>
  new Map([...all].filter(([id, { projectId }]) => !isDropped(id, projectId)))

/**
 * What the person typed about questions and neither asked nor decided yet. It outlives the views, so that they can look
 * something up meanwhile. Only the window has it.
 */
export const createQuestionDrafts = () => {
  const { subscribe, tell } = createListeners()
  let starts: ReadonlyMap<string, QuestionStart> = new Map()
  let answers: ReadonlyMap<string, Kept<QuestionAnswer>> = new Map()

  return {
    subscribe,

    /** The question that is about to be asked in each project, by the id of that. */
    starts: () => starts,

    start: (projectId: string, draft?: QuestionStart) => {
      const next = new Map(starts)
      if (draft) {
        next.set(projectId, draft)
      } else {
        next.delete(projectId)
      }
      starts = next
      tell()
    },

    /** The answers, by the ids of their questions. */
    answers: () => answers,

    answer: (projectId: string, id: string, draft?: QuestionAnswer) => {
      answers = draft ? new Map(answers).set(id, { projectId, draft }) : without(answers, (other) => other === id)
      tell()
    },

    /** What would be lost with the window, each by what it asks. */
    lost: () => [
      ...[...starts].flatMap(([id, { question, context }]) =>
        question.trim() || context.trim() ? { id, name: question.trim() || 'A question', isAsked: false } : []
      ),
      ...[...answers].flatMap(([id, { draft }]) => (isTyped(draft) ? { id, name: draft.question, isAsked: true } : []))
    ],

    /** Drops what is typed in a project that is deleted. */
    drop: (projectId: string) => {
      starts = new Map([...starts].filter(([id]) => id !== projectId))
      answers = without(answers, (_, other) => other === projectId)
      tell()
    }
  }
}

export type QuestionDrafts = ReturnType<typeof createQuestionDrafts>
