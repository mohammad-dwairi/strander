import type { Codebase } from '@ipc/types/codebase'
import type { LinkedPullRequest } from '@ipc/types/linked-pull-request'
import type { PullRequest } from '@ipc/types/pull-request'
import { linkedWords, type Said } from './words'

/** The most pull requests of a codebase that GitHub is asked about at once, which is the limit of the core. */
const MOST = 100

/** The pull requests of one codebase to ask about, the newest first. Of more than there can be, the oldest are left out. */
export interface AskedOf {
  readonly codebaseId: string
  readonly numbers: readonly number[]
}

/** Whether what a link names is still where the codebase leads to, and the person lets Strander read it there. */
const isThere = (codebases: readonly Codebase[], { codebaseId, repository }: LinkedPullRequest) =>
  codebases.some((one) => one.id === codebaseId && one.pullRequestsOf === repository)

/** What GitHub is asked for some links, codebase by codebase. */
export const askedOf = (codebases: readonly Codebase[], links: readonly LinkedPullRequest[]): AskedOf[] =>
  codebases.flatMap(({ id }) => {
    const own = links.filter((link) => link.codebaseId === id && isThere(codebases, link))
    const numbers = [...new Set(own.map(({ number }) => number))].sort((one, other) => other - one).slice(0, MOST)
    return numbers.length > 0 ? [{ codebaseId: id, numbers }] : []
  })

/** What the views of a tracker know of the pull requests that its tickets are linked to. */
export interface LinkedPulls {
  /** The title of one, or nothing when it was not read. */
  readonly title: (link: LinkedPullRequest) => string | undefined
  /** What there is to say of one, or nothing when it was not read. */
  readonly said: (link: LinkedPullRequest) => Said | undefined
  /** Opens one, where it can be. */
  readonly opens: (link: LinkedPullRequest) => (() => void) | undefined
}

/** Puts together what was read and where each one opens. */
export const linkedPulls = (
  codebases: readonly Codebase[],
  read: ReadonlyMap<string, readonly PullRequest[]>,
  onOpen: (link: LinkedPullRequest) => void
): LinkedPulls => {
  const found = (link: LinkedPullRequest) =>
    isThere(codebases, link) ? read.get(link.codebaseId)?.find(({ number }) => number === link.number) : undefined
  return {
    title: (link) => found(link)?.title,
    said: (link) => {
      const one = found(link)
      return one && linkedWords(one)
    },
    opens: (link) => (isThere(codebases, link) ? () => onOpen(link) : undefined)
  }
}
