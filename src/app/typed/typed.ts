import type { CodeFiles } from '@records/codebase'
import type { Writings } from '@records/item'
import type { TicketWritings } from '@records/tracker'

/** What is typed in the window, which outlives every view of it. */
export interface Typed {
  readonly writings: Writings
  readonly codeFiles: CodeFiles
  readonly ticketWritings: TicketWritings
}

/** All that something is typed in. What has to hold for each of them goes by this. */
export const storesOf = ({ writings, codeFiles, ticketWritings }: Typed) => [writings, codeFiles, ticketWritings]

/** Saves all that is typed, whatever it is typed in. */
export const saveTyped = (typed: Typed) => storesOf(typed).forEach((store) => store.saveAll())

/** Drops what is typed in a project that is deleted. */
export const dropTyped = (typed: Typed, projectId: string) => storesOf(typed).forEach((store) => store.drop(projectId))
