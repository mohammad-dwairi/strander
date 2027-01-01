import type { ProjectQuestion } from '@ipc/types/project-question'

/** What the person looks for among the questions of a project. */
export interface QuestionsView {
  /** The labels that are pressed. A question that is shown has all of them. */
  readonly labels: readonly string[]
  /** What is typed to find some. */
  readonly find: string
}

/** Every label that a question has, by its name. */
export const labelsOf = (questions: readonly ProjectQuestion[]) =>
  [...new Set(questions.flatMap(({ details }) => details.labels))].toSorted((a, b) => a.localeCompare(b))

/** Everything that a question can be found by: its labels, what it asks, and what is suggested or decided. */
const wordsIn = ({ details, suggestion, decision }: ProjectQuestion) =>
  [
    details.question,
    details.context,
    ...details.labels,
    ...details.answers.map(({ answer }) => answer),
    suggestion?.says.answer,
    decision?.says.answer,
    decision?.says.why
  ]
    .filter(Boolean)
    .join('\n')
    .toLowerCase()

/** Whether a question has every label that is pressed and every word that is typed. */
export const fits = (question: ProjectQuestion, { labels, find }: QuestionsView) => {
  const text = wordsIn(question)
  const words = find.toLowerCase().split(/\s+/).filter(Boolean)
  return labels.every((label) => question.details.labels.includes(label)) && words.every((word) => text.includes(word))
}

/** The labels to press: the pressed ones, and those that leave something of what is shown. */
export const labelsToPress = (questions: readonly ProjectQuestion[], view: QuestionsView) => {
  const left = labelsOf(questions.filter((question) => fits(question, view)))
  return labelsOf(questions).filter((label) => view.labels.includes(label) || left.includes(label))
}

/** How much it waits for the person: an answer that is suggested, then a ticket that needs one, then the rest. */
const rank = ({ suggestion, details }: ProjectQuestion) => (suggestion ? 0 : details.waiting.length > 0 ? 1 : 2)

const newestFirst = (one: string, other: string) => Date.parse(other) - Date.parse(one)

/** The questions that are open, what waits for the person first, and those that are decided, the last one first. */
export const openFirst = (questions: readonly ProjectQuestion[]) => ({
  open: questions
    .filter(({ decision }) => !decision)
    .toSorted((one, other) => rank(one) - rank(other) || newestFirst(one.createdAt, other.createdAt)),
  decided: questions
    .flatMap((question) => (question.decision ? { ...question, decision: question.decision } : []))
    .toSorted((one, other) => newestFirst(one.decision.at, other.decision.at))
})

/** The labels that are pressed and still there. The last question with one can be gone, or have another one now. */
export const stillPressed = (questions: readonly ProjectQuestion[], labels: readonly string[]) => {
  const known = labelsOf(questions)
  return labels.filter((label) => known.includes(label))
}
