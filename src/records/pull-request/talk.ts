import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { Remark } from '@ipc/types/remark'

/** Something that happened in a pull request: what somebody said, or commits that one person added in a row. */
export type Moment =
  | { readonly is: 'remark'; readonly at: string; readonly remark: Remark }
  | { readonly is: 'commits'; readonly at: string; readonly author: string; readonly count: number }

/** What was said and the commits, the oldest first. */
export const talkOf = ({ remarks, commits }: Pick<PullRequestRead, 'remarks' | 'commits'>): Moment[] => {
  const all: Moment[] = [
    ...commits.map(({ author, authoredAt }) => ({ is: 'commits' as const, at: authoredAt, author, count: 1 })),
    ...remarks.map((remark) => ({ is: 'remark' as const, at: remark.at, remark }))
  ]
  const moments: Moment[] = []
  for (const one of all.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const last = moments.at(-1)
    if (one.is === 'commits' && last?.is === 'commits' && last.author === one.author) {
      moments[moments.length - 1] = { ...one, count: last.count + 1 }
    } else {
      moments.push(one)
    }
  }
  return moments
}

/** What GitHub calls the person at this Mac, as far as a pull request says it: whoever wrote it, or said something of it. */
export const ownNameIn = ({ isOwn, author, remarks }: Pick<PullRequestRead, 'isOwn' | 'author' | 'remarks'>) =>
  isOwn ? author : remarks.flatMap((remark) => [remark, ...remark.replies]).find((said) => said.isOwn)?.author
