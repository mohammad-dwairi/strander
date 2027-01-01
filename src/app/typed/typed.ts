import type { CodeFiles } from '@records/codebase'
import type { Writings } from '@records/item'
import type { InstructionWritings } from '@records/project'
import type { QuestionDrafts } from '@records/question'
import type { TicketWritings } from '@records/tracker'

/** What is typed in the window, which outlives every view of it. */
export interface Typed {
  readonly writings: Writings
  readonly codeFiles: CodeFiles
  readonly ticketWritings: TicketWritings
  /** What is written for AI in the projects. */
  readonly instructionWritings: InstructionWritings
  /** What is typed about questions, which only the person asks and decides. Nothing saves it. */
  readonly questionDrafts: QuestionDrafts
}

/** All that something is typed in and saved from. What has to hold for each of them goes by this. */
export const storesOf = ({
  writings,
  codeFiles,
  ticketWritings,
  instructionWritings
}: Omit<Typed, 'questionDrafts'>) => [writings, codeFiles, ticketWritings, instructionWritings]

/** Saves all that is typed, whatever it is typed in. */
export const saveTyped = (typed: Parameters<typeof storesOf>[0]) => storesOf(typed).forEach((store) => store.saveAll())

/** Drops what is typed in a project that is deleted. */
export const dropTyped = (typed: Typed, projectId: string) =>
  [...storesOf(typed), typed.questionDrafts].forEach((store) => store.drop(projectId))
