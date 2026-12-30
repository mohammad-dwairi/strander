import type { IconName } from '@components/controls'
import type { Check } from '@ipc/types/check'
import type { CheckState } from '@ipc/types/check-state'
import type { PullRequest } from '@ipc/types/pull-request'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { RemarkKind } from '@ipc/types/remark-kind'
import type { ReviewSpot } from '@ipc/types/review-spot'

/** Whether something is well, failed, waits for somebody, is under way, or none of these. It gives the colour. */
export type Tone = 'good' | 'bad' | 'waiting' | 'busy' | 'plain'

export interface Said {
  readonly tone: Tone
  readonly icon?: IconName
  readonly words: string
}

const good = (words: string): Said => ({ tone: 'good', icon: 'check', words })

const bad = (words: string): Said => ({ tone: 'bad', icon: 'close', words })

const waiting = (words: string): Said => ({ tone: 'waiting', icon: 'warning', words })

const busy = (words: string): Said => ({ tone: 'busy', icon: 'clock', words })

export const checkWords: Record<CheckState, Said> = {
  passed: good('Passed'),
  failed: bad('Failed'),
  running: busy('Running'),
  skipped: { tone: 'plain', icon: 'minus', words: 'Skipped' }
}

/** The one thing about a pull request that a row has room for: what stands in its way first. */
export const rowWords = (one: PullRequest): Said | undefined => {
  if (one.hasConflicts) {
    return waiting('Merge conflicts')
  }
  if (one.checks === 'failed') {
    return bad('Checks failed')
  }
  if (one.decision === 'changesRequested') {
    return waiting('Changes requested')
  }
  if (one.checks === 'running') {
    return busy('Checks running')
  }
  if (one.decision === 'approved') {
    return good('Approved')
  }
  if (one.checks === 'passed') {
    return good('Checks passed')
  }
  return undefined
}

/** The same for one that a ticket is linked to, which can be merged by now. Something is always said of it. */
export const linkedWords = (one: PullRequest): Said => {
  if (one.state === 'merged') {
    return good('Merged')
  }
  if (one.state === 'closed') {
    return bad('Closed')
  }
  const said = rowWords(one)
  if (said) {
    return said
  }
  return one.isDraft ? { tone: 'plain', icon: 'pencil', words: 'Draft' } : { tone: 'plain', words: 'Open' }
}

const count = (checks: readonly Check[], state: CheckState) => checks.filter((check) => check.state === state).length

/** What all checks come to, or nothing when there are none. */
export const checksWords = (checks: readonly Check[]): Said | undefined => {
  const all = checks.length
  if (all === 0) {
    return undefined
  }
  const failed = count(checks, 'failed')
  const running = count(checks, 'running')
  const passed = count(checks, 'passed')
  const noun = all === 1 ? 'check' : 'checks'
  if (failed > 0) {
    return bad(all === 1 ? '1 check failed' : `${failed} of ${all} checks failed`)
  }
  if (running > 0) {
    return busy(all === 1 ? '1 check is running' : `${running} of ${all} checks are running`)
  }
  if (passed === 0) {
    return { ...checkWords.skipped, words: `${all} ${noun} skipped` }
  }
  return good(`${passed} ${passed === 1 ? 'check' : 'checks'} passed`)
}

/** What is to be said of a pull request before it can be merged, or that it was. */
export const stateWords = (pull: PullRequestRead): Said[] => {
  if (pull.state === 'merged') {
    return [good('Merged')]
  }
  if (pull.state === 'closed') {
    return [bad('Closed without a merge')]
  }
  const said: (Said | false | undefined)[] = [
    pull.isDraft && { tone: 'plain', icon: 'pencil', words: 'Draft' },
    pull.decision === 'approved' && good('Approved'),
    pull.decision === 'changesRequested' && waiting('Changes requested'),
    pull.decision === 'reviewRequired' && busy('A review is required'),
    pull.hasConflicts === false && good(`No merge conflicts with ${pull.into}`),
    pull.hasConflicts === true && waiting(`Merge conflicts with ${pull.into}`),
    pull.hasConflicts === null && busy('GitHub is still looking for merge conflicts')
  ]
  return said.filter((one) => one !== false && one !== undefined)
}

/** What somebody did, after their name. */
export const remarkWords: Record<RemarkKind, string> = {
  comment: 'commented',
  onFile: 'commented on',
  reviewed: 'reviewed',
  approved: 'approved',
  changesRequested: 'requested changes',
  dismissed: 'reviewed, which was dismissed'
}

/** The lines that a comment is about. */
export const linesWords = ({ side, from, to }: Pick<ReviewSpot, 'side' | 'from' | 'to'>): string => {
  const lines = from === to ? `line ${from}` : `lines ${from} to ${to}`
  return side === 'before' ? `${lines} before the change` : lines
}

/** What goes to GitHub beside the summary, when `older` of the comments are about an older commit. */
export const goesWords = (comments: number, older: number): string => {
  if (comments === 0) {
    return 'Everybody who can see the repository can read it there.'
  }
  const all = comments === 1 ? 'Your comment goes with it' : `Your ${comments} comments go with it`
  if (older === 0) {
    return `${all}, as one review.`
  }
  const some = comments === 1 ? 'It goes' : older === 1 ? '1 of them goes' : `${older} of them go`
  const are = older === 1 ? 'it is' : 'they are'
  return `${all}. ${some} as a review before it, because ${are} about an older commit.`
}

/** Which of the comments apps drafted, by the app of each. On GitHub nothing says so. */
export const draftedWords = (apps: readonly string[]): string => {
  const names = new Intl.ListFormat('en-US').format(new Set(apps))
  const some = apps.length === 1 ? '1 comment' : `${apps.length} comments`
  return `${names} drafted ${some}. On GitHub, everything is sent in your name.`
}

export const commitWords = (count: number) => (count === 1 ? '1 commit' : `${count} commits`)
