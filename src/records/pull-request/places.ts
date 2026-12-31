import type { ReviewSpot } from '@ipc/types/review-spot'

/** A pull request of a codebase. */
export interface PullRequestPlace {
  readonly codebaseId: string
  readonly number: number
}

const TAB = /^pull-request:([^:]+):(\d+)$/

/** The id of the tab of a pull request. No item has it, because theirs are UUIDs. */
export const pullRequestTabId = ({ codebaseId, number }: PullRequestPlace) => `pull-request:${codebaseId}:${number}`

const NEW_TAB = /^pull-request:([^:]+):new$/

/** The id of the tab in which the person writes a new one, of which a codebase has one at a time. */
export const newPullRequestTabId = (codebaseId: string) => `pull-request:${codebaseId}:new`

/** The codebase whose new pull request has the tab with that id, or nothing for a tab of anything else. */
export const newPullRequestTabAt = (id?: string) => (id ? NEW_TAB.exec(id)?.[1] : undefined)

/** The pull request whose tab has that id, or nothing for a tab of anything else. */
export const pullRequestTabAt = (id?: string): PullRequestPlace | undefined => {
  const [, codebaseId, number] = (id && TAB.exec(id)) || []
  return codebaseId ? { codebaseId, number: Number(number) } : undefined
}

/** The codebase whose pull request, or whose new one, has the tab with that id, or nothing for a tab of anything else. */
export const codebaseOfPullTab = (id?: string) => pullRequestTabAt(id)?.codebaseId ?? newPullRequestTabAt(id)

/** A comment that the person writes right now, which nobody keeps yet. */
export interface OpenComment {
  /** That of the comment, also of one that is there already. */
  readonly id: string
  readonly spot: ReviewSpot
  readonly text: string
  /** The one that is changed, or nothing for a new one. */
  readonly revision?: number
}

/** What is written below the comments of others, by the number that GitHub gave each. */
export type Answers = Readonly<Record<number, string>>

/** What a person looks at in a pull request. */
export interface PullRequestView {
  readonly part: 'overview' | 'commits' | 'files'
  /** The way of the file that is chosen, or nothing for the first one. */
  readonly path?: string
  /** The commit that is open among the commits, with the way of the file that is chosen in it. */
  readonly commit?: { readonly id: string; readonly path?: string }
  /** What they were writing stays while they look at something else. */
  readonly writing?: readonly OpenComment[]
  /** Their answers that are not sent, by what each one answers. */
  readonly answers?: Answers
}

export const firstView: PullRequestView = { part: 'overview' }
