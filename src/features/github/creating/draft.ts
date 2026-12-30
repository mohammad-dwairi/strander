import type { TicketRef } from '@features/trackers'

/** The longest title and text that GitHub takes, with some room. */
export const LONGEST_TITLE = 256

export const LONGEST_TEXT = 60_000

/** What the person chose or typed for a pull request. What is not here is Strander's proposal. */
export interface PullRequestDraft {
  readonly into?: string
  readonly title?: string
  readonly text?: string
  /** Null when they want none. */
  readonly ticket?: TicketRef | null
}
